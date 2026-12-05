export type DailyQuote = {
  quote: string;
  author: string;
};

export const DAILY_QUOTES: DailyQuote[] = [
  { quote: 'Well done is better than well said.', author: 'Benjamin Franklin' },
  { quote: 'Energy and persistence conquer all things.', author: 'Benjamin Franklin' },
  { quote: 'Lost time is never found again.', author: 'Benjamin Franklin' },
  { quote: 'Never leave that till tomorrow which you can do today.', author: 'Benjamin Franklin' },
  { quote: 'Do the hard jobs first. The easy jobs will take care of themselves.', author: 'Dale Carnegie' },
  { quote: 'Either you run the day, or the day runs you.', author: 'Jim Rohn' },
  { quote: 'Discipline is the bridge between goals and accomplishment.', author: 'Jim Rohn' },
  { quote: 'Motivation is what gets you started. Habit is what keeps you going.', author: 'Jim Ryun' },
  { quote: 'Concentrate all your thoughts upon the work at hand.', author: 'Alexander Graham Bell' },
  { quote: 'The way to get started is to quit talking and begin doing.', author: 'Walt Disney' },
  { quote: 'Focus on being productive instead of busy.', author: 'Tim Ferriss' },
  { quote: 'You do not rise to the level of your goals. You fall to the level of your systems.', author: 'James Clear' },
  { quote: 'Every action you take is a vote for the type of person you wish to become.', author: 'James Clear' },
  { quote: 'Habits are the compound interest of self-improvement.', author: 'James Clear' },
  { quote: 'What you do every day matters more than what you do once in a while.', author: 'Gretchen Rubin' },
  { quote: 'Amateurs sit and wait for inspiration. The rest of us just get up and go to work.', author: 'Stephen King' },
  { quote: 'Start where you are. Use what you have. Do what you can.', author: 'Arthur Ashe' },
  { quote: 'The future depends on what you do today.', author: 'Mahatma Gandhi' },
  { quote: 'If you spend too much time thinking about a thing, you will never get it done.', author: 'Bruce Lee' },
  { quote: 'Plans are only good intentions unless they immediately degenerate into hard work.', author: 'Peter Drucker' },
  { quote: 'Until we can manage time, we can manage nothing else.', author: 'Peter Drucker' },
  { quote: 'Action is the foundational key to all success.', author: 'Pablo Picasso' },
  { quote: 'The secret of getting ahead is getting started.', author: 'Mark Twain' },
  { quote: 'Show up, show up, show up, and after a while the muse shows up, too.', author: 'Isabel Allende' },
  { quote: 'Success is the sum of small efforts, repeated day in and day out.', author: 'Robert Collier' },
  { quote: 'Do not watch the clock; do what it does. Keep going.', author: 'Sam Levenson' },
  { quote: 'We are what we repeatedly do. Excellence, then, is not an act, but a habit.', author: 'Will Durant' },
  { quote: 'No great thing is created suddenly.', author: 'Epictetus' },
  { quote: 'The man who moves a mountain begins by carrying away small stones.', author: 'Confucius' },
  { quote: 'A year from now you will wish you had started today.', author: 'Karen Lamb' },
];

export function quoteForDate(date = new Date()): DailyQuote {
  const start = Date.UTC(date.getFullYear(), 0, 0);
  const today = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const dayOfYear = Math.round((today - start) / 86_400_000);
  const index = ((dayOfYear % DAILY_QUOTES.length) + DAILY_QUOTES.length) % DAILY_QUOTES.length;
  return DAILY_QUOTES[index];
}
