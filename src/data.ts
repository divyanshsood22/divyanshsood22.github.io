export type RoomObjectId =
  | 'setup'
  | 'music'
  | 'laptop'
  | 'projects'
  | 'experience'
  | 'resume'
  | 'sponsor'
  | 'tv'
  | 'cat'
  | 'about'
  | 'kairo';

export const OBJECTS: { id: RoomObjectId; label: string; hint: string }[] = [
  { id: 'setup', label: 'Setup', hint: 'what I’m playing' },
  { id: 'music', label: 'Music', hint: 'what I’m hearing' },
  { id: 'laptop', label: 'Laptop', hint: 'coding + activity' },
  { id: 'projects', label: 'Projects', hint: 'things I shipped' },
  { id: 'experience', label: 'Experience', hint: 'roles so far' },
  { id: 'resume', label: 'Resume', hint: 'latest PDF' },
  { id: 'sponsor', label: 'Sponsor', hint: 'tip jar' },
  { id: 'tv', label: 'TV', hint: 'what I’m watching' },
  { id: 'about', label: 'About', hint: 'me + socials' },
  { id: 'cat', label: 'Cat', hint: 'do not disturb' },
  { id: 'kairo', label: 'Kairo', hint: 'house companion' },
];

export const PROJECTS = [
  {
    name: 'DruVeda',
    tag: 'Start-up',
    desc: 'Ayurvedic skincare brand and store, co-founded and built end to end.',
    img: 'projects/druveda.jpg',
    href: 'https://druveda.odoo.com/',
  },
  {
    name: 'SwiftBites',
    tag: 'Full-stack',
    desc: 'Food delivery platform for small restaurants — ordering, tracking, admin.',
    img: 'projects/swiftbites.jpg',
    href: 'https://github.com/divyanshsood22/SwiftBites',
  },
  {
    name: 'Watchfolio',
    tag: 'PWA',
    desc: 'Personal movie & TV tracker, installable, with Web Push alerts.',
    img: 'projects/watchfolio.jpg',
    href: 'https://sood-watchfolio.vercel.app/',
  },
  {
    name: 'Hisably',
    tag: 'Product',
    desc: 'Private multi-user expense ledger with nightly reminders.',
    img: 'projects/hisably.jpg',
    href: 'https://hisably-one.vercel.app/',
  },
  {
    name: 'Expense Tracker',
    tag: 'Tool',
    desc: 'My own clean-luxury ledger for knowing where the money went.',
    img: 'projects/expense.jpg',
    href: 'https://expense-ledger-sood.vercel.app/',
  },
  {
    name: 'Automated Resume',
    tag: 'Automation',
    desc: 'Resume that rebuilds and releases itself on every push.',
    img: 'projects/resume.jpg',
    href: 'https://github.com/divyanshsood22/resume/releases',
  },
  {
    name: 'Sorting Visualizer',
    tag: 'Interactive',
    desc: 'Sorting algorithms you can watch, step and race.',
    img: 'projects/sorting.jpg',
    href: 'https://divyanshsood22.github.io/sorting-visualizer/',
  },
  {
    name: 'Portfolio Website',
    tag: 'This site',
    desc: 'The portfolio you are standing inside right now.',
    img: 'projects/portfolio.jpg',
    href: 'https://github.com/divyanshsood22/divyanshsood22.github.io',
  },
];

export const EXPERIENCE = [
  {
    role: 'Co-founder',
    org: 'DruVeda',
    note: 'Building an Ayurvedic skincare brand — store, product, everything.',
  },
  {
    role: 'Manager',
    org: 'Craftero',
    note: 'Running operations and community for a creative studio.',
  },
  {
    role: 'Community Manager',
    org: 'Graphic Era University',
    note: 'Student community, events and developer culture on campus.',
  },
  {
    role: 'BTech CSE ’28',
    org: 'Graphic Era University, Dehradun',
    note: 'Computer science, shipping side projects the whole way.',
  },
];

export const SOCIALS = [
  { name: 'GitHub', href: 'https://github.com/divyanshsood22' },
  { name: 'LinkedIn', href: 'https://www.linkedin.com/in/divyanshsood22' },
  { name: 'Instagram', href: 'https://www.instagram.com/divyanshsood22' },
  { name: 'LeetCode', href: 'https://leetcode.com/u/divyanshsood22' },
  { name: 'Steam', href: 'https://steamcommunity.com/id/divyansh_5473' },
];

export const RESUME_URL =
  'https://github.com/divyanshsood22/resume/releases/latest/download/Divyansh_Sood_resume.pdf';
export const UPI_ID = 'divyanshsood22@okicici';
