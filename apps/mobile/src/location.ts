import * as Location from "expo-location";

const STATE_CODES: Record<string, string> = {
  Alabama: "AL", Alaska: "AK", Arizona: "AZ", Arkansas: "AR", California: "CA", Colorado: "CO", Connecticut: "CT", Delaware: "DE",
  "District of Columbia": "DC", Florida: "FL", Georgia: "GA", Hawaii: "HI", Idaho: "ID", Illinois: "IL", Indiana: "IN", Iowa: "IA",
  Kansas: "KS", Kentucky: "KY", Louisiana: "LA", Maine: "ME", Maryland: "MD", Massachusetts: "MA", Michigan: "MI", Minnesota: "MN",
  Mississippi: "MS", Missouri: "MO", Montana: "MT", Nebraska: "NE", Nevada: "NV", "New Hampshire": "NH", "New Jersey": "NJ",
  "New Mexico": "NM", "New York": "NY", "North Carolina": "NC", "North Dakota": "ND", Ohio: "OH", Oklahoma: "OK", Oregon: "OR",
  Pennsylvania: "PA", "Rhode Island": "RI", "South Carolina": "SC", "South Dakota": "SD", Tennessee: "TN", Texas: "TX", Utah: "UT",
  Vermont: "VT", Virginia: "VA", Washington: "WA", "West Virginia": "WV", Wisconsin: "WI", Wyoming: "WY",
};

/**
 * Device-reported US state, used for the trading geofence. The server re-checks every order;
 * a production build must add server-side IP/geolocation verification (e.g. a geo-compliance vendor).
 */
export async function currentState(): Promise<{ state: string | null; error?: string }> {
  const perm = await Location.requestForegroundPermissionsAsync();
  if (perm.status !== "granted") return { state: null, error: "Location permission is required to trade." };
  const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
  const [place] = await Location.reverseGeocodeAsync(pos.coords);
  if (!place || place.isoCountryCode !== "US") return { state: null, error: "Trading is available in the US only." };
  const region = place.region ?? "";
  return { state: region.length === 2 ? region.toUpperCase() : STATE_CODES[region] ?? null };
}
