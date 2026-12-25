export type Device = {
  id: string;
  name: string;
  room: string;
  type: "light" | "thermostat" | "lock" | "garage" | "tv" | "fan" | "camera" | "sensor";
  on: boolean;
  value?: number;
  unit?: string;
  detail?: string;
};

export type InventoryItem = {
  id: string;
  name: string;
  location: "Fridge" | "Pantry";
  quantity: string;
  expiry: string;
  status: "fresh" | "soon" | "expired";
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
  { id: "fridge", name: "Refrigerator", room: "Kitchen", type: "sensor", on: true, detail: "37°F · Good" },
  { id: "bed-light", name: "Bedroom lights", room: "Bedroom", type: "light", on: false, value: 35, unit: "%" },
  { id: "bed-lamp", name: "Bedside lamp", room: "Bedroom", type: "light", on: true, value: 20, unit: "%" },
  { id: "bed-fan", name: "Ceiling fan", room: "Bedroom", type: "fan", on: true, value: 2, unit: "" },
  { id: "bed-window", name: "Window sensor", room: "Bedroom", type: "sensor", on: true, detail: "Open" },
  { id: "bath-light", name: "Vanity lights", room: "Bathroom", type: "light", on: false, value: 75, unit: "%" },
  { id: "bath-fan", name: "Exhaust fan", room: "Bathroom", type: "fan", on: false },
  { id: "bath-sensor", name: "Leak sensor", room: "Bathroom", type: "sensor", on: true, detail: "Dry" },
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

export const inventory: InventoryItem[] = [
  { id: "milk", name: "Whole milk", location: "Fridge", quantity: "½ gallon", expiry: "Tomorrow", status: "soon", low: true, icon: "🥛" },
  { id: "eggs", name: "Eggs", location: "Fridge", quantity: "8 eggs", expiry: "Dec 30", status: "fresh", icon: "🥚" },
  { id: "chicken", name: "Chicken breast", location: "Fridge", quantity: "1.5 lb", expiry: "Dec 27", status: "soon", icon: "🍗" },
  { id: "spinach", name: "Baby spinach", location: "Fridge", quantity: "1 bag", expiry: "Dec 26", status: "soon", icon: "🥬" },
  { id: "yogurt", name: "Greek yogurt", location: "Fridge", quantity: "3 cups", expiry: "Jan 3", status: "fresh", icon: "🥣" },
  { id: "cheese", name: "Cheddar cheese", location: "Fridge", quantity: "6 oz", expiry: "Jan 12", status: "fresh", icon: "🧀" },
  { id: "tomatoes", name: "Cherry tomatoes", location: "Fridge", quantity: "1 pint", expiry: "Dec 29", status: "fresh", icon: "🍅" },
  { id: "pepper", name: "Bell peppers", location: "Fridge", quantity: "2", expiry: "Dec 28", status: "fresh", icon: "🫑" },
  { id: "avocado", name: "Avocado", location: "Fridge", quantity: "1", expiry: "Today", status: "soon", low: true, icon: "🥑" },
  { id: "berries", name: "Blueberries", location: "Fridge", quantity: "½ pint", expiry: "Yesterday", status: "expired", icon: "🫐" },
  { id: "butter", name: "Salted butter", location: "Fridge", quantity: "2 sticks", expiry: "Feb 2", status: "fresh", icon: "🧈" },
  { id: "hummus", name: "Hummus", location: "Fridge", quantity: "1 tub", expiry: "Dec 31", status: "fresh", icon: "🫘" },
  { id: "rice", name: "Basmati rice", location: "Pantry", quantity: "3 lb", expiry: "Aug 2027", status: "fresh", icon: "🍚" },
  { id: "pasta", name: "Penne pasta", location: "Pantry", quantity: "2 boxes", expiry: "Sep 2027", status: "fresh", icon: "🍝" },
  { id: "beans", name: "Black beans", location: "Pantry", quantity: "3 cans", expiry: "Jun 2028", status: "fresh", icon: "🫘" },
  { id: "chickpeas", name: "Chickpeas", location: "Pantry", quantity: "2 cans", expiry: "Mar 2028", status: "fresh", icon: "🫛" },
  { id: "tortillas", name: "Flour tortillas", location: "Pantry", quantity: "6", expiry: "Dec 29", status: "fresh", icon: "🫓" },
  { id: "bread", name: "Sourdough bread", location: "Pantry", quantity: "4 slices", expiry: "Tomorrow", status: "soon", low: true, icon: "🍞" },
  { id: "oats", name: "Rolled oats", location: "Pantry", quantity: "1 canister", expiry: "Nov 2027", status: "fresh", icon: "🌾" },
  { id: "oil", name: "Olive oil", location: "Pantry", quantity: "¼ bottle", expiry: "May 2027", status: "fresh", low: true, icon: "🫒" },
  { id: "broth", name: "Chicken broth", location: "Pantry", quantity: "1 carton", expiry: "Apr 2027", status: "fresh", icon: "🥫" },
  { id: "garlic", name: "Garlic", location: "Pantry", quantity: "2 bulbs", expiry: "Jan 10", status: "fresh", icon: "🧄" },
  { id: "onion", name: "Yellow onions", location: "Pantry", quantity: "3", expiry: "Jan 8", status: "fresh", icon: "🧅" },
  { id: "cereal", name: "Honey oat cereal", location: "Pantry", quantity: "1 box", expiry: "Jul 2027", status: "fresh", icon: "🥣" },
  { id: "spice", name: "Chili flakes", location: "Pantry", quantity: "1 jar", expiry: "Oct 2027", status: "fresh", icon: "🌶️" },
];

export const meals = [
  { name: "Spicy chicken rice bowls", time: "30 min", match: 92, have: ["Chicken", "Basmati rice", "Spinach", "Peppers"], missing: ["Lime"], note: "Uses the chicken and spinach expiring soon" },
  { name: "Creamy tomato penne", time: "25 min", match: 86, have: ["Penne", "Tomatoes", "Yogurt", "Garlic"], missing: ["Fresh basil"], note: "Quick, cozy, and kid-friendly" },
  { name: "Crispy chickpea tacos", time: "20 min", match: 80, have: ["Chickpeas", "Tortillas", "Avocado"], missing: ["Cilantro", "Lime"], note: "A fast meat-free dinner" },
];

export const calendarEvents = [
  { day: "MON", date: 22, time: "8:00 AM", title: "School drop-off", person: "Lina & Zayn", color: "blue" },
  { day: "MON", date: 22, time: "6:00 PM", title: "Electric bill due", person: "$124.60", color: "amber" },
  { day: "TUE", date: 23, time: "7:00 AM", title: "Trash & recycling", person: "Curbside", color: "green" },
  { day: "TUE", date: 23, time: "5:30 PM", title: "Soccer practice", person: "Zayn", color: "purple" },
  { day: "WED", date: 24, time: "10:00 AM", title: "Dentist appointment", person: "Nadia", color: "blue" },
  { day: "THU", date: 25, time: "All day", title: "Family day", person: "Everyone", color: "green" },
  { day: "FRI", date: 26, time: "3:30 PM", title: "Library books due", person: "Lina", color: "amber" },
  { day: "FRI", date: 26, time: "7:00 PM", title: "Movie night", person: "Everyone", color: "purple" },
  { day: "SAT", date: 27, time: "11:00 AM", title: "Grocery pickup", person: "Suhel", color: "green" },
  { day: "SUN", date: 28, time: "1:00 PM", title: "Lunch with grandparents", person: "Family", color: "blue" },
];

export const routines = [
  { id: "morning", name: "Good Morning", icon: "sun", description: "Start the house gently", color: "#e5ad63", steps: ["Open bedroom shades", "Set thermostat to 72°", "Turn on kitchen lights", "Start coffee maker"] },
  { id: "leaving", name: "Leaving Home", icon: "away", description: "Secure and save energy", color: "#86a992", steps: ["Turn off all lights", "Set thermostat to 68°", "Lock front door", "Close garage door"] },
  { id: "movie", name: "Movie Night", icon: "movie", description: "Settle in for a cozy film", color: "#8f8bb4", steps: ["Dim living room lights to 15%", "Turn on Family TV", "Set thermostat to 71°", "Lock front door"] },
  { id: "night", name: "Good Night", icon: "moon", description: "Close down for the night", color: "#7584a3", steps: ["Turn off downstairs lights", "Lock all doors", "Close garage door", "Set bedroom fan to 2"] },
];
