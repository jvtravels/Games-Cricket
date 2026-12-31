/** Home-city choices (Indian cities). The server still checks whatever is submitted, so "Other" can be free text. */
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
export function matchCities(q: string, n = 6): string[] {
  const t = fold(q.trim());
  if (!t) return CITIES.slice(0, n);
  const pre = CITIES.filter((c) => fold(c).startsWith(t));
  const mid = CITIES.filter((c) => !fold(c).startsWith(t) && fold(c).includes(t));
  return [...pre, ...mid].slice(0, n);
}
