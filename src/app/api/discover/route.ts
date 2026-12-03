import { NextResponse } from "next/server";

type OSMElement = {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
};

const categoryFilters: Record<string, string[]> = {
  all: ['["shop"]', '["office"]', '["craft"]', '["amenity"~"restaurant|cafe|bar|fast_food|dentist|doctors|clinic|bank|pharmacy|school|language_school|beauty_salon|hairdresser|car_repair|veterinary"]'],
  shops: ['["shop"]', '["craft"]'],
  services: ['["office"]', '["amenity"~"restaurant|cafe|bar|fast_food|dentist|doctors|clinic|bank|pharmacy|school|language_school"]'],
  agencies: ['["office"~"advertising_agency|consulting|it|design|marketing"]', '["craft"~"advertising|computer|electronics_repair"]'],
  local: [
    '["shop"~"bakery|florist|hairdresser|beauty|jewelry|clothes|tailor|optician|car_repair|bicycle|gift|confectionery|butcher|greengrocer|massage|tattoo|copyshop"]',
    '["amenity"~"cafe|restaurant|fast_food"]',
    '["craft"~"electrician|plumber|carpenter|painter|photographer|repair|shoemaker|tailor"]',
  ],
};

const largeChains = /^(lidl|aldi|carrefour|delhaize|colruyt|brico|decathlon|quick|mcdonald'?s|burger king|pizza hut|domino's|subway|starbucks|paul|ing|bnp paribas|belfius|kbc|proximus|orange|base|ikea|action|kruidvat|medi.?market|jbc|zeeman|renault service)(\b|\s|$)/i;

function clean(value: string | undefined, max = 180) {
  return (value || "").replace(/[<>]/g, "").trim().slice(0, max);
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const location = clean(searchParams.get("location") || "Brussels, Belgium", 100);
  const category = clean(searchParams.get("category") || "all", 20);
  if (!categoryFilters[category]) {
    return NextResponse.json({ error: "Choose a supported business category." }, { status: 400 });
  }

  try {
    const geoUrl = new URL("https://nominatim.openstreetmap.org/search");
    geoUrl.searchParams.set("q", location);
    geoUrl.searchParams.set("format", "jsonv2");
    geoUrl.searchParams.set("limit", "1");
    const geoResponse = await fetch(geoUrl, {
      headers: { "User-Agent": "ONON-AI-Sales-Prototype/0.1 (local user-initiated business directory search)" },
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    if (!geoResponse.ok) throw new Error("The location lookup service is temporarily unavailable.");
    const geocoded = await geoResponse.json();
    if (!Array.isArray(geocoded) || !geocoded[0]?.boundingbox) {
      return NextResponse.json({ error: "We couldn't find that location. Try a city or town, such as Brussels, Belgium." }, { status: 404 });
    }

    const latitude = Number(geocoded[0].lat);
    const longitude = Number(geocoded[0].lon);
    const selectors = categoryFilters[category].map((filter) =>
      ["node", "way", "relation"].map((type) => `${type}${filter}(around:3500,${latitude},${longitude});`).join("\n")
    ).join("\n");
    const overpassQuery = `[out:json][timeout:25];(\n${selectors}\n);out center tags 80;`;
    const endpoints = [
      "https://ovp.dresel.systems/api/interpreter",
      "https://overpass-api.de/api/interpreter",
    ];
    let overpassResponse: Response | null = null;
    for (const endpoint of endpoints) {
      try {
        const candidate = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8", "User-Agent": "ONON-AI-Sales-Prototype/0.1" },
          body: new URLSearchParams({ data: overpassQuery }),
          cache: "no-store",
          signal: AbortSignal.timeout(25000),
        });
        if (candidate.ok) {
          overpassResponse = candidate;
          break;
        }
      } catch {
        // Try the next public Overpass instance.
      }
    }
    if (!overpassResponse) throw new Error("The public business directory is busy. Please wait a moment and try again.");
    const payload = await overpassResponse.json();
    const seen = new Set<string>();
    const businesses = (payload.elements as OSMElement[] || []).flatMap((element) => {
      const tags = element.tags || {};
      const name = clean(tags.name, 120);
      if (!name) return [];
      if (category === "local" && largeChains.test(name)) return [];
      const key = name.toLowerCase();
      if (seen.has(key)) return [];
      seen.add(key);
      const lat = element.lat ?? element.center?.lat;
      const lon = element.lon ?? element.center?.lon;
      const website = tags.website || tags["contact:website"] || "";
      const type = tags.shop ? "Shop: " + tags.shop
        : tags.office ? "Office: " + tags.office
        : tags.craft ? "Craft: " + tags.craft
        : tags.amenity ? "Service: " + tags.amenity
        : "Business";
      const address = [tags["addr:housenumber"], tags["addr:street"], tags["addr:postcode"], tags["addr:city"]].filter(Boolean).join(" ");
      const evidence = [type, address ? "Address listed: " + address : "", website ? "Website listed in public directory" : "No website listed in this directory record"].filter(Boolean).join(". ");
      const score = Math.min(95, 45 + (website ? 25 : 0) + (address ? 15 : 0) + (tags.phone || tags["contact:phone"] ? 10 : 0));
      return [{
        id: "osm-" + element.type + "-" + element.id,
        company: name,
        industry: type,
        website,
        address,
        latitude: lat,
        longitude: lon,
        score,
        source: "OpenStreetMap",
        notes: "Public directory listing. " + evidence + ". A missing website field is not proof that the business has no website; search manually before outreach. This record does not establish that the business needs ONON AI.",
        mapUrl: lat && lon ? `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=17/${lat}/${lon}` : "",
      }];
    });
    return NextResponse.json({
      location: geocoded[0].display_name,
      count: businesses.length,
      businesses,
      source: "OpenStreetMap contributors",
      attribution: "Data © OpenStreetMap contributors, ODbL.",
      note: "Directory presence is not proof of product fit. A missing website field is only a research lead; verify manually. No contact details are harvested and no messages are sent.",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Business discovery failed.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
