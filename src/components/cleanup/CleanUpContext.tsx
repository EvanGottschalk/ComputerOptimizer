'use client';

/**
 * Shared state for the Clean up section: the current scan (live via Server-Sent Events),
 * its suggestions, and the Review & Clean drawer. All three tabs read from here.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { API_ROUTES } from '@config/app_config';
import { CLEANUP_TEXT } from '@config/ui_text';
import { api, ApiError } from '@/lib/apiClient';
import type { CleanupItemView, ScanSummaryView, SuggestionsView } from '@/lib/scanTypes';
import { useToast } from '@/components/ui/Toast';
import { ReviewDrawer } from './ReviewDrawer';

export interface ReviewRequest {
  title: string;
  items: CleanupItemView[];
  /** Which items start ticked. Safe items by default; the user's own files never are. */
  preselect: 'safe' | 'all';
}

interface CleanUpState {
  scan: ScanSummaryView | null;
  /** True once the latest scan has been fetched on load. */
  loaded: boolean;
  starting: boolean;
  suggestions: SuggestionsView | null;
  /** Total of the previous finished scan of the same folders (for the progress estimate). */
  previousTotal: number | null;
  /** Changes after every cleanup, so tabs re-fetch. */
  version: number;
  startScan: (roots?: string[]) => Promise<void>;
  cancelScan: () => Promise<void>;
  /** Pauses (true) or resumes (false) the running scan. */
  pauseScan: (paused: boolean) => Promise<void>;
  openReview: (request: ReviewRequest) => void;
  afterClean: () => void;
}

const CleanUpContext = createContext<CleanUpState | null>(null);

export function useCleanUp(): CleanUpState {
  const ctx = useContext(CleanUpContext);
  if (!ctx) throw new Error('useCleanUp must be used inside <CleanUpProvider>');
  return ctx;
}

const sameRoots = (a: string[], b: string[]) =>
  a.length === b.length && a.every((r, i) => r.toLowerCase() === b[i]?.toLowerCase());

export function CleanUpProvider({
  children,
  autoReviewSafe = false,
}: {
  children: ReactNode;
  /** Open "Review safe items" as soon as suggestions load (?review=safe). */
  autoReviewSafe?: boolean;
}) {
  const toast = useToast();
  const [scan, setScan] = useState<ScanSummaryView | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [starting, setStarting] = useState(false);
  const [suggestions, setSuggestions] = useState<SuggestionsView | null>(null);
  const [previous, setPrevious] = useState<ScanSummaryView | null>(null);
  const [version, setVersion] = useState(0);
  const [review, setReview] = useState<ReviewRequest | null>(null);
  // A new key per opening, so the drawer starts fresh (selection, result) every time.
  const [reviewKey, setReviewKey] = useState(0);
  const openReview = useCallback((request: ReviewRequest) => {
    setReview(request);
    setReviewKey((k) => k + 1);
  }, []);

  // The latest scan, if the server has one (e.g. after a page reload).
  useEffect(() => {
    api
      .get<{ scan: ScanSummaryView | null }>(API_ROUTES.scan)
      .then((res) => setScan(res.scan))
      .catch(() => undefined)
      .finally(() => setLoaded(true));
  }, []);

  // Live progress while a scan runs.
  const runningId = scan?.status === 'running' ? scan.id : null;
  useEffect(() => {
    if (!runningId) return;
    const source = new EventSource(API_ROUTES.scanEvents(runningId));
    const update = (event: MessageEvent<string>) => setScan(JSON.parse(event.data));
    source.addEventListener('progress', update);
    source.addEventListener('finished', (event) => {
      update(event);
      source.close();
    });
    source.onerror = () => {
      // The stream dropped: ask once for the current state instead of retrying forever.
      source.close();
      api
        .get<{ scan: ScanSummaryView }>(API_ROUTES.scanById(runningId))
        .then((res) => setScan(res.scan))
        .catch(() => undefined);
    };
    return () => source.close();
  }, [runningId]);

  // Suggestions for a finished scan (again after each cleanup). With ?review=safe, the safe
  // items open once, as soon as the first suggestions arrive.
  const doneId = scan?.status === 'done' ? scan.id : null;
  const autoReviewPending = useRef(autoReviewSafe);
  useEffect(() => {
    if (!doneId) return;
    let cancelled = false;
    api
      .get<SuggestionsView>(API_ROUTES.scanSuggestions(doneId))
      .then((res) => {
        if (cancelled) return;
        setSuggestions(res);
        if (autoReviewPending.current) {
          autoReviewPending.current = false;
          const items = res.categories.filter((c) => c.safety === 'safe').flatMap((c) => c.items);
          if (items.length > 0) {
            openReview({ title: CLEANUP_TEXT.review.titleSafe, items, preselect: 'safe' });
          }
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [doneId, version, openReview]);

  const startScan = useCallback(
    async (roots?: string[]) => {
      setStarting(true);
      try {
        if (scan?.status === 'done') setPrevious(scan);
        const res = await api.post<{ scan: ScanSummaryView }>(
          API_ROUTES.scan,
          roots ? { roots } : undefined,
        );
        setSuggestions(null);
        setScan(res.scan);
      } catch (error) {
        toast({
          tone: 'error',
          message: error instanceof ApiError ? error.message : String(error),
        });
      } finally {
        setStarting(false);
      }
    },
    [scan, toast],
  );

  const cancelScan = useCallback(async () => {
    if (!scan) return;
    await api.delete(API_ROUTES.scanById(scan.id)).catch(() => undefined);
  }, [scan]);

  const pauseScan = useCallback(
    async (paused: boolean) => {
      if (!scan) return;
      try {
        // The live stream also reports the change; this answer just makes it show at once.
        const res = await api.patch<{ scan: ScanSummaryView }>(API_ROUTES.scanById(scan.id), {
          paused,
        });
        setScan(res.scan);
      } catch (error) {
        toast({
          tone: 'error',
          message: error instanceof ApiError ? error.message : String(error),
        });
      }
    },
    [scan, toast],
  );

  const afterClean = useCallback(() => {
    setVersion((v) => v + 1);
    if (scan) {
      api
        .get<{ scan: ScanSummaryView }>(API_ROUTES.scanById(scan.id))
        .then((res) => setScan(res.scan))
        .catch(() => undefined);
    }
  }, [scan]);

  const previousTotal =
    scan && previous && sameRoots(scan.roots, previous.roots) ? previous.totalBytes : null;

  const value = useMemo<CleanUpState>(
    () => ({
      scan,
      loaded,
      starting,
      suggestions: suggestions && scan && suggestions.scanId === scan.id ? suggestions : null,
      previousTotal,
      version,
      startScan,
      cancelScan,
      pauseScan,
      openReview,
      afterClean,
    }),
    [
      scan,
      loaded,
      starting,
      suggestions,
      previousTotal,
      version,
      startScan,
      cancelScan,
      pauseScan,
      openReview,
      afterClean,
    ],
  );

  return (
    <CleanUpContext.Provider value={value}>
      {children}
      <ReviewDrawer
        key={reviewKey}
        request={review}
        scanId={scan?.id ?? null}
        onClose={() => setReview(null)}
        onCleaned={afterClean}
      />
    </CleanUpContext.Provider>
  );
}
