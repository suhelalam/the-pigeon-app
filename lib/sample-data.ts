export type Device = {
  id: string;
  name: string;
  room: string;
  type: "light" | "thermostat" | "lock" | "garage" | "tv" | "fan" | "camera" | "sensor" | "switch" | "blind";
  on: boolean;
  value?: number;
  unit?: string;
  detail?: string;
  /** Sensors report; they can't be switched. */
  readOnly?: boolean;
  /** Range for `value`. A device without a max has nothing to set. */
  min?: number;
  max?: number;
  step?: number;
  /** The hub that owns the device. Missing for demo devices. */
  connector?: string;
  unavailable?: boolean;
};

export type SampleFood = {
  id: string;
  name: string;
  location: "Fridge" | "Pantry";
  quantity: string;
  /** Relative to the day the demo home is first created. */
  expiresInDays: number;
  low?: boolean;
  icon: string;
};

export const household = [
  { name: "Suhel", role: "Admin", initials: "SA", color: "#ddb17a" },
  { name: "Nadia", role: "Adult", initials: "NR", color: "#9bb8a6" },
  { name: "Zayn", role: "Teen", initials: "ZK", color: "#a9afd1" },
  { name: "Lina", role: "Child", initials: "LK", color: "#d9a5a5" },
];

export const initialDevices: Device[] = [
  { id: "living-main", name: "Ceiling lights", room: "Living Room", type: "light", on: true, value: 68, unit: "%" },
  { id: "living-lamp", name: "Corner lamp", room: "Living Room", type: "light", on: true, value: 42, unit: "%" },
  { id: "living-tv", name: "Family TV", room: "Living Room", type: "tv", on: false, detail: "Standby" },
  { id: "living-thermostat", name: "Thermostat", room: "Living Room", type: "thermostat", on: true, value: 72, unit: "°" },
  { id: "kitchen-lights", name: "Kitchen lights", room: "Kitchen", type: "light", on: true, value: 82, unit: "%" },
  { id: "counter-lights", name: "Counter lights", room: "Kitchen", type: "light", on: false, value: 55, unit: "%" },
  { id: "coffee", name: "Coffee maker", room: "Kitchen", type: "sensor", on: false, detail: "Ready" },
  { id: "fridge", name: "Refrigerator", room: "Kitchen", type: "sensor", on: true, detail: "37°F · Good", readOnly: true },
  { id: "bed-light", name: "Bedroom lights", room: "Bedroom", type: "light", on: false, value: 35, unit: "%" },
  { id: "bed-lamp", name: "Bedside lamp", room: "Bedroom", type: "light", on: true, value: 20, unit: "%" },
  { id: "bed-fan", name: "Ceiling fan", room: "Bedroom", type: "fan", on: true, value: 2, unit: "" },
  { id: "bed-window", name: "Window sensor", room: "Bedroom", type: "sensor", on: true, detail: "Open", readOnly: true },
  { id: "bath-light", name: "Vanity lights", room: "Bathroom", type: "light", on: false, value: 75, unit: "%" },
  { id: "bath-fan", name: "Exhaust fan", room: "Bathroom", type: "fan", on: false },
  { id: "bath-sensor", name: "Leak sensor", room: "Bathroom", type: "sensor", on: true, detail: "Dry", readOnly: true },
  { id: "garage-door", name: "Garage door", room: "Garage", type: "garage", on: false, detail: "Closed" },
  { id: "garage-light", name: "Garage light", room: "Garage", type: "light", on: false, value: 100, unit: "%" },
  { id: "front-lock", name: "Front door", room: "Garage", type: "lock", on: true, detail: "Locked" },
  { id: "drive-camera", name: "Driveway camera", room: "Garage", type: "camera", on: true, detail: "Live" },
  { id: "door-camera", name: "Doorbell camera", room: "Garage", type: "camera", on: true, detail: "Live" },
];

export const initialDeliveries = [
  { id: 1, source: "Fridge", title: "Milk expires tomorrow", detail: "Use it tonight or add it to the grocery list.", time: "8 min ago", tone: "amber", icon: "milk" },
  { id: 2, source: "Laundry", title: "Laundry finished", detail: "The washer cycle completed 10 minutes ago.", time: "10 min ago", tone: "blue", icon: "washer" },
  { id: 3, source: "Home", title: "Trash day is tomorrow", detail: "Put the trash bin out before 7:00 AM.", time: "32 min ago", tone: "green", icon: "trash" },
  { id: 4, source: "Front door", title: "Package delivered", detail: "A package was left by the front door.", time: "1 hr ago", tone: "purple", icon: "package" },
  { id: 5, source: "Weather", title: "Rain expected at 6 PM", detail: "The bedroom window is still open.", time: "2 hrs ago", tone: "blue", icon: "rain" },
  { id: 6, source: "Energy", title: "Energy use is lower today", detail: "You have used 12% less than your daily average.", time: "3 hrs ago", tone: "green", icon: "energy" },
  { id: 7, source: "Calendar", title: "Soccer practice in 45 minutes", detail: "Leave by 5:25 PM to arrive on time.", time: "Just now", tone: "amber", icon: "calendar" },
];

export const inventory: SampleFood[] = [
  { id: "milk", name: "Whole milk", location: "Fridge", quantity: "½ gallon", expiresInDays: 1, low: true, icon: "🥛" },
  { id: "eggs", name: "Eggs", location: "Fridge", quantity: "8 eggs", expiresInDays: 5, icon: "🥚" },
  { id: "chicken", name: "Chicken breast", location: "Fridge", quantity: "1.5 lb", expiresInDays: 2, icon: "🍗" },
  { id: "spinach", name: "Baby spinach", location: "Fridge", quantity: "1 bag", expiresInDays: 1, icon: "🥬" },
  { id: "yogurt", name: "Greek yogurt", location: "Fridge", quantity: "3 cups", expiresInDays: 9, icon: "🥣" },
  { id: "cheese", name: "Cheddar cheese", location: "Fridge", quantity: "6 oz", expiresInDays: 18, icon: "🧀" },
  { id: "tomatoes", name: "Cherry tomatoes", location: "Fridge", quantity: "1 pint", expiresInDays: 4, icon: "🍅" },
  { id: "pepper", name: "Bell peppers", location: "Fridge", quantity: "2", expiresInDays: 3, icon: "🫑" },
  { id: "avocado", name: "Avocado", location: "Fridge", quantity: "1", expiresInDays: 0, low: true, icon: "🥑" },
  { id: "berries", name: "Blueberries", location: "Fridge", quantity: "½ pint", expiresInDays: -1, icon: "🫐" },
  { id: "butter", name: "Salted butter", location: "Fridge", quantity: "2 sticks", expiresInDays: 39, icon: "🧈" },
  { id: "hummus", name: "Hummus", location: "Fridge", quantity: "1 tub", expiresInDays: 6, icon: "🫘" },
  { id: "rice", name: "Basmati rice", location: "Pantry", quantity: "3 lb", expiresInDays: 300, icon: "🍚" },
  { id: "pasta", name: "Penne pasta", location: "Pantry", quantity: "2 boxes", expiresInDays: 300, icon: "🍝" },
  { id: "beans", name: "Black beans", location: "Pantry", quantity: "3 cans", expiresInDays: 300, icon: "🫘" },
  { id: "chickpeas", name: "Chickpeas", location: "Pantry", quantity: "2 cans", expiresInDays: 300, icon: "🫛" },
  { id: "tortillas", name: "Flour tortillas", location: "Pantry", quantity: "6", expiresInDays: 4, icon: "🫓" },
  { id: "bread", name: "Sourdough bread", location: "Pantry", quantity: "4 slices", expiresInDays: 1, low: true, icon: "🍞" },
  { id: "oats", name: "Rolled oats", location: "Pantry", quantity: "1 canister", expiresInDays: 300, icon: "🌾" },
  { id: "oil", name: "Olive oil", location: "Pantry", quantity: "¼ bottle", expiresInDays: 300, low: true, icon: "🫒" },
  { id: "broth", name: "Chicken broth", location: "Pantry", quantity: "1 carton", expiresInDays: 300, icon: "🥫" },
  { id: "garlic", name: "Garlic", location: "Pantry", quantity: "2 bulbs", expiresInDays: 16, icon: "🧄" },
  { id: "onion", name: "Yellow onions", location: "Pantry", quantity: "3", expiresInDays: 14, icon: "🧅" },
  { id: "cereal", name: "Honey oat cereal", location: "Pantry", quantity: "1 box", expiresInDays: 300, icon: "🥣" },
  { id: "spice", name: "Chili flakes", location: "Pantry", quantity: "1 jar", expiresInDays: 300, icon: "🌶️" },
];

export const meals = [
  { name: "Spicy chicken rice bowls", time: "30 min", match: 92, have: ["Chicken", "Basmati rice", "Spinach", "Peppers"], missing: ["Lime"], note: "Uses the chicken and spinach expiring soon" },
  { name: "Creamy tomato penne", time: "25 min", match: 86, have: ["Penne", "Tomatoes", "Yogurt", "Garlic"], missing: ["Fresh basil"], note: "Quick, cozy, and kid-friendly" },
  { name: "Crispy chickpea tacos", time: "20 min", match: 80, have: ["Chickpeas", "Tortillas", "Avocado"], missing: ["Cilantro", "Lime"], note: "A fast meat-free dinner" },
];

/** dayOffset is relative to Monday of the week the demo home is first created. */
export const calendarEvents = [
  { dayOffset: 0, time: "08:00", title: "School drop-off", person: "Lina & Zayn", color: "blue" },
  { dayOffset: 0, time: "18:00", title: "Electric bill due", person: "$124.60", color: "amber" },
  { dayOffset: 1, time: "07:00", title: "Trash & recycling", person: "Curbside", color: "green" },
  { dayOffset: 1, time: "17:30", title: "Soccer practice", person: "Zayn", color: "purple" },
  { dayOffset: 2, time: "10:00", title: "Dentist appointment", person: "Nadia", color: "blue" },
  { dayOffset: 3, time: "19:00", title: "Family dinner", person: "Everyone", color: "green" },
  { dayOffset: 4, time: "15:30", title: "Library books due", person: "Lina", color: "amber" },
  { dayOffset: 4, time: "19:00", title: "Movie night", person: "Everyone", color: "purple" },
  { dayOffset: 5, time: "11:00", title: "Grocery pickup", person: "Suhel", color: "green" },
  { dayOffset: 6, time: "13:00", title: "Lunch with grandparents", person: "Family", color: "blue" },
] as const;
