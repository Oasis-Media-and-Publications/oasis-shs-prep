import { CONTACT_EMAIL } from '@/lib/account-config';

export const metadata = { title: 'Privacy' };

export default function PrivacyPage() {
  return (
    <>
      <h2>Privacy</h2>
      <p>Oasis SHS Prep is run by Oasis Media and Publications Ltd. This page says what we save about you and who can see it.</p>
      <h3>Without an account</h3>
      <p>Your progress stays on your device. We do not receive it.</p>
      <h3>With an account</h3>
      <p>We save:</p>
      <ul>
        <li>your name, year and, if you give it, your school</li>
        <li>your Google email address and basic Google profile, which Google gives us when you sign in; we never see your Google password</li>
        <li>the questions you try, your marks, your mock results and your study plan</li>
        <li>when you last used the site.</li>
      </ul>
      <p>We use this to save your progress across your devices, to show you what to study next, and to run and improve the site. We do not sell it or use it for advertising.</p>
      <h3>Who can see it</h3>
      <ul>
        <li>You.</li>
        <li>The admins of Oasis SHS Prep.</li>
        <li>Anyone who has a parent link you made. They see your name, year, scores, weak topics and when you last practised, but not your email address or your answers. You can turn a link off at any time.</li>
        <li>The companies that host the site and its database for us, Vercel and Supabase. Their computers may be outside Ghana.</li>
      </ul>
      <h3>If you are under 18</h3>
      <p>Ask a parent or guardian to read this page and agree before you make an account.</p>
      <h3>Your choices</h3>
      <p>You can correct your details, clear your progress or delete your account from My account and My progress. Deleting your account removes everything listed above from our database. Backup copies are removed within the following weeks.</p>
      {CONTACT_EMAIL && <p>For questions, or to ask for a copy of your data, write to <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.</p>}
    </>
  );
}
