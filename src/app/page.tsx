import { redirect } from 'next/navigation';
import { HOME_SECTION, SECTIONS } from '@config/ui_config';

export default function Home() {
  redirect(SECTIONS[HOME_SECTION].href);
}
