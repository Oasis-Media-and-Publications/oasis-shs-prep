import Link from 'next/link';
import ContinueCard from '@/components/study/ContinueCard';
import { chapters } from '@/lib/content';

export default function Home() {
  const all = chapters();
  const questions = all.reduce((n, c) => n + c.q.length, 0);
  const titles = Object.fromEntries(all.filter((c) => c.subject === 'am').map((c) => [c.id, `Year ${c.year}, Chapter ${c.ch}: ${c.title}`]));
  const cards = [
    { href: '/book/', plain: true, title: 'Textbook', text: `Read every Additional Mathematics chapter for Years 1 to 3, with step-by-step worked examples and answer checks.`, cta: 'Open the textbook' },
    { href: '/study', title: 'Study tools', text: 'Find your weak topics, get a week-by-week plan to your exam, and do ten questions a day.', cta: 'Plan my study' },
    { href: '/practice', title: 'Practice', text: `${questions} WASSCE-style questions by chapter, marked line by line with M, A and B marks, with hints and full solutions.`, cta: 'Choose a chapter' },
    { href: '/mock', title: 'Mock papers', text: 'Timed Paper 1 and Paper 2 mocks in the WASSCE format, with your score by topic at the end.', cta: 'Sit a mock' },
    { href: '/progress', title: 'My progress', text: 'See your strong and weak topics, and the questions you got wrong, so you know what to revise next.', cta: 'See my progress' },
  ];
  return (
    <>
      <section className="hero">
        <h2>Learn it, practise it, pass it</h2>
        <p>The SHS Additional Mathematics textbook and question bank in one place, for Ghana&apos;s new curriculum. It works on any phone or computer, and offline once installed.</p>
      </section>
      <ContinueCard titles={titles} />
      <div className="homegrid">
        {cards.map((c) => {
          const body = (<><h3>{c.title}</h3><p>{c.text}</p><span className="cta">{c.cta} →</span></>);
          return c.plain
            ? <a key={c.title} href={c.href} className="homecard">{body}</a>
            : <Link key={c.title} href={c.href} className="homecard">{body}</Link>;
        })}
      </div>
    </>
  );
}
