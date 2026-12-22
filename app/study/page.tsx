import Link from 'next/link';

export const metadata = { title: 'Study tools' };

const TOOLS = [
  { href: '/study/check', title: 'Weak-topic check', text: 'Answer questions from every topic area and see which chapters to study first.', cta: 'Find my weak topics' },
  { href: '/study/plan', title: 'Study plan', text: 'Give your exam date and get a list of chapters for each week, weakest first, with time kept for mock papers.', cta: 'Make my plan' },
  { href: '/study/daily', title: "Today's ten", text: 'Ten questions a day. The ones you missed come back until you know them.', cta: 'Do my ten' },
  { href: '/study/set', title: 'Practice sets', text: '5, 10 or 20 objective questions from any year, topic or chapter, with or without a timer.', cta: 'Start a set' },
];

export default function StudyPage() {
  return (
    <>
      <h2>Study tools</h2>
      <p>New here? Take the weak-topic check first, then make your study plan.</p>
      <div className="homegrid">
        {TOOLS.map((t) => (
          <Link key={t.href} href={t.href} className="homecard"><h3>{t.title}</h3><p>{t.text}</p><span className="cta">{t.cta} →</span></Link>
        ))}
      </div>
    </>
  );
}
