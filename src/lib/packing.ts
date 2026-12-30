export interface PackingCategory {
  title: string;
  items: string[];
}

export interface DestinationTips {
  packing: PackingCategory[];
  localTips: string[];
}

const HILLS = ["ooty", "kodaikanal", "munnar", "manali", "shimla", "darjeeling", "coorg"];
const BEACHES = ["goa", "pondicherry", "mahabalipuram", "kanyakumari", "rameswaram", "gokarna"];
const TEMPLES = ["madurai", "rameswaram", "varanasi", "kanyakumari"];

export function buildPackingAndTips(
  destination: string,
  daysCount = 3
): DestinationTips {
  const lower = destination.toLowerCase();
  const isHill = HILLS.some((k) => lower.includes(k));
  const isBeach = BEACHES.some((k) => lower.includes(k));
  const isTemple = TEMPLES.some((k) => lower.includes(k));
  const isManali = lower.includes("manali");

  const clothesCount = Math.max(2, Math.min(daysCount, 7));

  const essentials = [
    "Government Photo ID (Aadhaar / PAN / Passport)",
    "Train / Bus / Hotel booking screenshots (offline backup)",
    "Phone charger & power bank",
    "Reusable water bottle",
    "Small cash & UPI backup for autos/local shops",
    "Basic first-aid kit & personal medicines",
  ];

  const clothing = [
    `${clothesCount} breathable outfits + extra undergarments`,
    "Comfortable walking shoes or sneakers",
    "Flip-flops / sandals for evenings or stays",
    "Light shawl, stole, or cap for sun protection",
  ];

  if (isHill) {
    clothing.push("Warm jacket / hoodie / fleece layer");
    clothing.push("Extra socks (mist & cold mornings)");
    clothing.push("Compact umbrella or light rain poncho");
  }
  if (isManali) {
    clothing.push("Thermal innerwear, woolen cap & gloves (winter/snow)");
    clothing.push("Grippy waterproof boots if visiting snow points");
  }
  if (isBeach) {
    clothing.push("Swimwear & quick-dry towel");
    clothing.push("Sunglasses & high-SPF sunscreen");
  }
  if (isTemple) {
    clothing.push("Modest traditional attire (check temple dress rules)");
    clothing.push("Slip-on footwear (easy to remove at temple entrances)");
  }

  const toiletries = [
    "Toothbrush, toothpaste & face wash",
    "Lip balm & moisturizer (especially for hills/winter)",
    "Wet wipes & pocket hand sanitizer",
    "Sunscreen & insect/mosquito repellent",
  ];

  const localTips: string[] = [
    "Always verify current opening hours, ticket prices & holidays on official sites.",
    "Save offline maps of your destination before heading into low-signal areas.",
  ];

  if (isTemple) {
    localTips.unshift(
      "Major temples (e.g., Meenakshi, Ramanathaswamy, Kashi Vishwanath) restrict phones/bags inside — carry minimal items and use official cloakrooms."
    );
  }
  if (lower.includes("goa") || lower.includes("pondicherry")) {
    localTips.unshift(
      "Renting a scooter? Carry a valid driving license, wear a helmet, and take photos of existing scratches before riding."
    );
  }
  if (isHill) {
    localTips.unshift(
      "Start hill sightseeing early in the morning to beat afternoon mist and traffic."
    );
  }
  if (isManali) {
    localTips.unshift(
      "Check live road/weather advisories before planning Atal Tunnel or snow pass day trips."
    );
  }
  if (lower.includes("agra")) {
    localTips.unshift(
      "The Taj Mahal is traditionally closed on Fridays — verify official dates & timings before booking."
    );
  }
  if (lower.includes("rameswaram")) {
    localTips.unshift(
      "Dhanushkodi road access closes before dusk — plan your visit for morning or early afternoon."
    );
  }

  return {
    packing: [
      { title: "Documents & Tech", items: essentials },
      { title: "Clothing & Gear", items: clothing },
      { title: "Toiletries & Care", items: toiletries },
    ],
    localTips,
  };
}
