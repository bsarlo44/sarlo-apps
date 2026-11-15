export interface Recommendation {
  id: string;
  title: string;
  category: string;
  description: string;
  frequency: string;
  reason: string;
  source: string;
  url: string;
  conditions: string;
  reviewedAt: string;
  days: number | null;
}
export const recommendations: Recommendation[] = [
  {
    id: 'smoke',
    title: 'Test your smoke alarms',
    category: 'Home',
    description:
      'Press the test button on each alarm. Make sure everyone knows what the alarm sounds like.',
    frequency: 'Monthly',
    reason: 'A working alarm gives your family time to get outside.',
    source: 'U.S. Fire Administration',
    url: 'https://www.usfa.fema.gov/prevention/home-fires/prepare-for-fire/smoke-alarms/',
    conditions:
      'Follow the instructions for your particular alarm. Replace alarms according to their manufacturer’s guidance.',
    reviewedAt: '2026-11-14',
    days: 30,
  },
  {
    id: 'tires',
    title: 'Check tire pressure when cold',
    category: 'Vehicles',
    description:
      'Use the pressure listed on your vehicle’s placard or owner’s manual. Include the spare if equipped.',
    frequency: 'Monthly and before a long trip',
    reason: 'Correct pressure supports handling and tire life.',
    source: 'NHTSA',
    url: 'https://www.nhtsa.gov/vehicle-safety/tires',
    conditions:
      'Use the vehicle recommendation, rather than the maximum printed on the tire. Follow manufacturer guidance.',
    reviewedAt: '2026-11-14',
    days: 30,
  },
  {
    id: 'recall',
    title: 'Check your vehicle for recalls',
    category: 'Vehicles',
    description: 'Look up your VIN on the official NHTSA recall page.',
    frequency: 'Periodically',
    reason: 'An open safety recall may have a free remedy from the manufacturer.',
    source: 'NHTSA',
    url: 'https://www.nhtsa.gov/recalls',
    conditions: 'Use the actual vehicle VIN. This app does not send or look up your VIN.',
    reviewedAt: '2026-11-14',
    days: null,
  },
  {
    id: 'vet',
    title: 'Plan preventive pet care',
    category: 'Pets',
    description:
      'Ask your veterinarian about examinations, vaccination and parasite prevention for your pet.',
    frequency: 'Set with your veterinarian',
    reason: 'A personal care plan accounts for age, health and lifestyle.',
    source: 'American Veterinary Medical Association',
    url: 'https://www.avma.org/resources-tools/pet-owners/petcare',
    conditions:
      'This is a planning prompt. Species, age, geography and medical needs change recommendations.',
    reviewedAt: '2026-11-14',
    days: null,
  },
  {
    id: 'family-walk',
    title: 'Schedule a family walk',
    category: 'Family',
    description:
      'Choose a familiar route, leave the phone in your pocket and enjoy a little unhurried time together.',
    frequency: 'As it suits your family',
    reason: 'Small moments together can be easier to protect than elaborate plans.',
    source: 'CDC · adding physical activity',
    url: 'https://www.cdc.gov/physical-activity-basics/adding-adults/what-counts.html',
    conditions: 'Adapt the route to age, access needs, weather and safety. No prescribed schedule.',
    reviewedAt: '2026-11-14',
    days: null,
  },
  {
    id: 'date-night',
    title: 'Plan a date',
    category: 'Marriage',
    description:
      'Ask your spouse what would feel restful or enjoyable. Make any needed childcare arrangements.',
    frequency: 'Choose together',
    reason: 'A little preparation makes intentional time easier to keep.',
    source: 'For Your Marriage · an initiative of the USCCB',
    url: 'https://www.foryourmarriage.org/blogs/why-date-nights-matter/',
    conditions: 'Choose a rhythm that suits both of you; spending money is optional.',
    reviewedAt: '2026-11-15',
    days: null,
  },
  {
    id: 'family-time',
    title: 'Plan uninterrupted family time',
    category: 'Family',
    description:
      'Choose an activity together and put away distractions. Set a time that fits your family.',
    frequency: 'Choose your own rhythm',
    reason: 'A planning prompt for the family time you asked Steward to help protect.',
    source: 'User-requested family planning prompt',
    url: '',
    conditions:
      'No prescribed frequency or duration. You choose the activity, timing and repeat interval.',
    reviewedAt: '2026-11-15',
    days: null,
  },
  {
    id: 'child-time',
    title: 'Spend 20 uninterrupted minutes with your child',
    category: 'Family',
    description:
      'Let your child help choose an age-appropriate activity and give them your full attention.',
    frequency: 'Choose your own rhythm',
    reason: 'A personal planning prompt for one-on-one attention with each child.',
    source: 'User-selected 20-minute prompt; CDC guidance on child-led attention',
    url: 'https://www.cdc.gov/parenting-toddlers/communication/child-led-play.html',
    conditions:
      'The 20-minute target is your requested planning choice, not a CDC-prescribed duration. CDC child-led play guidance is aimed at young children; adapt the activity and time to your child.',
    reviewedAt: '2026-11-15',
    days: null,
  },
  {
    id: 'documents',
    title: 'Review your important documents',
    category: 'Personal',
    description:
      'Check that you know where identification, insurance details and emergency contacts are kept.',
    frequency: 'When circumstances change',
    reason: 'Accessible, current information makes unexpected situations easier to manage.',
    source: 'Ready.gov',
    url: 'https://www.ready.gov/financial-preparedness',
    conditions:
      'Keep sensitive documents in an appropriate secure place. Steward does not require storing their contents.',
    reviewedAt: '2026-11-14',
    days: null,
  },
  {
    id: 'prayer',
    title: 'Choose a regular time for prayer',
    category: 'Prayer',
    description:
      'Choose a time and place for prayer. Start simply, with the day’s readings or an intention.',
    frequency: 'One-time setup; repeat if you choose',
    reason: 'A small, dependable space helps make prayer part of daily life.',
    source: 'USCCB · Daily Mass readings',
    url: 'https://bible.usccb.org/daily-bible-reading',
    conditions:
      'A suggestion, not a spiritual obligation or measure of faithfulness. Adjust for your season of life.',
    reviewedAt: '2026-11-14',
    days: null,
  },
];
