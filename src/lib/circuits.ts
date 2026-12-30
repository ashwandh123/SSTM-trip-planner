export interface CircuitStop {
  name: string;
  state: string;
  lat: number;
  lng: number;
  nights: string;
  highlight: string;
}

export interface MultiCityCircuit {
  id: string;
  title: string;
  region: string;
  idealDays: string;
  tagline: string;
  approxTransport: string;
  stops: CircuitStop[];
}

export const POPULAR_CIRCUITS: MultiCityCircuit[] = [
  {
    id: "tn-sacred-triangle",
    title: "Southern Sacred Triangle",
    region: "Tamil Nadu",
    idealDays: "4–5 days",
    tagline: "Temple towers, ocean bridge & India's southern tip sunrise.",
    approxTransport: "Train / NH highway (approx. ₹600–₹1,800/person loop, est.)",
    stops: [
      {
        name: "Madurai",
        state: "Tamil Nadu",
        lat: 9.9252,
        lng: 78.1198,
        nights: "1–2 nights",
        highlight: "Meenakshi Amman Temple & Jigarthanda",
      },
      {
        name: "Rameswaram",
        state: "Tamil Nadu",
        lat: 9.2876,
        lng: 79.3129,
        nights: "1 night",
        highlight: "Ramanathaswamy Temple, Pamban Bridge & Dhanushkodi",
      },
      {
        name: "Kanyakumari",
        state: "Tamil Nadu",
        lat: 8.0883,
        lng: 77.5385,
        nights: "1 night",
        highlight: "Vivekananda Rock Memorial & Triveni Sangam sunrise",
      },
    ],
  },
  {
    id: "ecr-coastal-loop",
    title: "ECR Coastal & French Heritage",
    region: "Tamil Nadu & Puducherry",
    idealDays: "3–4 days",
    tagline: "Breezy East Coast Road drive from rock temples to White Town cafés.",
    approxTransport: "ECR bus / cab (approx. ₹350–₹1,200/person loop, est.)",
    stops: [
      {
        name: "Chennai",
        state: "Tamil Nadu",
        lat: 13.0827,
        lng: 80.2707,
        nights: "Start / End",
        highlight: "Marina Beach, Mylapore & departure hub",
      },
      {
        name: "Mahabalipuram",
        state: "Tamil Nadu",
        lat: 12.6208,
        lng: 80.1945,
        nights: "1 night",
        highlight: "Shore Temple, Five Rathas & Krishna's Butterball",
      },
      {
        name: "Pondicherry",
        state: "Puducherry",
        lat: 11.9416,
        lng: 79.8083,
        nights: "1–2 nights",
        highlight: "White Town, Rock Beach, Auroville & cafés",
      },
    ],
  },
  {
    id: "golden-triangle",
    title: "India's Classic Golden Triangle",
    region: "North India",
    idealDays: "5–6 days",
    tagline: "Mughal wonders, Pink City forts, and vibrant royal heritage.",
    approxTransport: "Fast trains / Expressway bus (approx. ₹1,200–₹3,500/person, est.)",
    stops: [
      {
        name: "Delhi",
        state: "Delhi NCR",
        lat: 28.6139,
        lng: 77.209,
        nights: "1–2 nights",
        highlight: "India Gate, Qutub Minar & Chandni Chowk",
      },
      {
        name: "Agra",
        state: "Uttar Pradesh",
        lat: 27.1767,
        lng: 78.0081,
        nights: "1 night",
        highlight: "Taj Mahal sunrise & Agra Fort",
      },
      {
        name: "Jaipur",
        state: "Rajasthan",
        lat: 26.9124,
        lng: 75.7873,
        nights: "2 nights",
        highlight: "Amber Fort, Hawa Mahal & City Palace",
      },
    ],
  },
  {
    id: "western-ghats-hills",
    title: "Mist & Tea Hills Circuit",
    region: "Kerala & Tamil Nadu",
    idealDays: "5 days",
    tagline: "Emerald tea estates, shola peaks, waterfalls & tranquil hill lakes.",
    approxTransport: "Hill buses / cab (approx. ₹900–₹2,800/person loop, est.)",
    stops: [
      {
        name: "Kochi",
        state: "Kerala",
        lat: 9.9312,
        lng: 76.2673,
        nights: "Start / End",
        highlight: "Fort Kochi & gateway rail/air hub",
      },
      {
        name: "Munnar",
        state: "Kerala",
        lat: 10.0889,
        lng: 77.0595,
        nights: "2 nights",
        highlight: "Eravikulam National Park & tea plantations",
      },
      {
        name: "Kodaikanal",
        state: "Tamil Nadu",
        lat: 10.2381,
        lng: 77.4892,
        nights: "2 nights",
        highlight: "Kodai Lake, Pillar Rocks & Coaker's Walk",
      },
    ],
  },
  {
    id: "nilgiri-queen-escape",
    title: "Nilgiri & Palani Hill Escape",
    region: "Tamil Nadu",
    idealDays: "4–5 days",
    tagline: "Toy train nostalgia, botanical gardens & twin misty hill stations.",
    approxTransport: "Toy train + hill bus/cab (approx. ₹700–₹2,400/person, est.)",
    stops: [
      {
        name: "Coimbatore",
        state: "Tamil Nadu",
        lat: 11.0168,
        lng: 76.9558,
        nights: "Start / End",
        highlight: "Main rail/air hub & Mettupalayam route",
      },
      {
        name: "Ooty",
        state: "Tamil Nadu",
        lat: 11.4102,
        lng: 76.695,
        nights: "2 nights",
        highlight: "Botanical Garden, Doddabetta & toy train",
      },
      {
        name: "Kodaikanal",
        state: "Tamil Nadu",
        lat: 10.2381,
        lng: 77.4892,
        nights: "2 nights",
        highlight: "Pine Forest, Bryant Park & cliffside walks",
      },
    ],
  },
];
