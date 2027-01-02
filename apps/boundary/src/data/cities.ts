/** Home-city suggestions for India (other countries: CITY_HINTS in data/countries.ts). Any city can be typed; the server checks it. */
export const CITIES = [
  "Agartala", "Agra", "Ahmedabad", "Ajmer", "Aligarh", "Allahabad", "Amravati", "Amritsar", "Aurangabad", "Bareilly",
  "Belgaum", "Bengaluru", "Bhavnagar", "Bhilai", "Bhopal", "Bhubaneswar", "Bikaner", "Bokaro", "Chandigarh", "Chennai",
  "Coimbatore", "Cuttack", "Dehradun", "Delhi", "Dhanbad", "Durgapur", "Faridabad", "Gandhinagar", "Ghaziabad", "Goa",
  "Gorakhpur", "Gulbarga", "Guntur", "Gurugram", "Guwahati", "Gwalior", "Howrah", "Hubli", "Hyderabad", "Imphal",
  "Indore", "Jabalpur", "Jaipur", "Jalandhar", "Jammu", "Jamnagar", "Jamshedpur", "Jodhpur", "Kanpur", "Kochi",
  "Kolhapur", "Kolkata", "Kota", "Kozhikode", "Lucknow", "Ludhiana", "Madurai", "Mangaluru", "Meerut", "Moradabad",
  "Mumbai", "Mysuru", "Nagpur", "Nashik", "Navi Mumbai", "Noida", "Patna", "Pune", "Raipur", "Rajkot",
  "Ranchi", "Rourkela", "Salem", "Shillong", "Shimla", "Siliguri", "Solapur", "Srinagar", "Surat", "Thane",
  "Thiruvananthapuram", "Thrissur", "Tiruchirappalli", "Tirupati", "Udaipur", "Ujjain", "Vadodara", "Varanasi", "Vijayawada", "Visakhapatnam",
  "Warangal",
];
const fold = (s: string) => s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();
/** Prefix matches first, then contains; at most `n`. */
export function matchCities(q: string, n = 6, list: readonly string[] = CITIES): string[] {
  const t = fold(q.trim());
  if (!t) return list.slice(0, n);
  const pre = list.filter((c) => fold(c).startsWith(t));
  const mid = list.filter((c) => !fold(c).startsWith(t) && fold(c).includes(t));
  return [...pre, ...mid].slice(0, n);
}
