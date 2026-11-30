import { PLACEHOLDER_TEXT } from '@config/ui_text';

// Temporary landing screen. Phase 1 replaces this with the app shell
// (sidebar + Clean Up / Speed Up / Settings) and a redirect to /clean-up.
export default function Home() {
  return (
    <main className="flex min-h-full items-center justify-center p-8">
      <section className="w-full max-w-lg rounded-2xl border border-surface-border bg-surface p-10 text-center backdrop-blur-xl">
        <h1 className="bg-gradient-to-r from-accent to-accent-alt bg-clip-text text-4xl font-semibold tracking-tight text-transparent">
          {PLACEHOLDER_TEXT.title}
        </h1>
        <p className="mt-3 text-muted">{PLACEHOLDER_TEXT.subtitle}</p>
        <p className="mt-8 font-mono text-xs text-muted">{PLACEHOLDER_TEXT.status}</p>
      </section>
    </main>
  );
}
