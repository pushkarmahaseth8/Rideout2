/* RIDEOUT demo data and configuration. All students are simulated. */

const DSCE_CAMPUS = {
  name: 'DSCE Campus, Kumaraswamy Layout',
  coords: [12.909477, 77.566833], // latlong.net listing for DSCE
};

// Approximate neighbourhood centres, not surveyed points. Verify on OpenStreetMap before presenting.
const DESTINATIONS = {
  'Jayanagar 4th Block': { name: 'Jayanagar 4th Block', coords: [12.925, 77.5938] },
  'Jayanagar 3rd Block': { name: 'Jayanagar 3rd Block', coords: [12.9298, 77.5836] },
  'JP Nagar 7th Phase': { name: 'JP Nagar 7th Phase', coords: [12.887, 77.5855] },
  'JP Nagar 6th Phase': { name: 'JP Nagar 6th Phase', coords: [12.9045, 77.5865] },
  'BTM Layout': { name: 'BTM Layout', coords: [12.9166, 77.6101] },
  'BTM 2nd Stage': { name: 'BTM 2nd Stage', coords: [12.9135, 77.6108] },
  'Banashankari': { name: 'Banashankari', coords: [12.915, 77.5468] },
  'Banashankari 3rd Stage': { name: 'Banashankari 3rd Stage', coords: [12.9238, 77.5573] },
  'Electronic City': { name: 'Electronic City', coords: [12.8452, 77.6602] },
  'Koramangala': { name: 'Koramangala', coords: [12.9352, 77.6245] },
};

// Ten hand-placed pickup points, each within about 300 m of the campus centre (not surveyed).
const CAMPUS_PICKUPS = {
  'Pickup 1': { name: 'Campus pickup 1 (north-east)', coords: [12.9092, 77.5672] },
  'Pickup 2': { name: 'Campus pickup 2 (south-west)', coords: [12.9074, 77.5655] },
  'Pickup 3': { name: 'Campus pickup 3 (west)', coords: [12.9101, 77.5659] },
  'Pickup 4': { name: 'Campus pickup 4 (east)', coords: [12.9086, 77.5684] },
  'Pickup 5': { name: 'Campus pickup 5 (north)', coords: [12.9104, 77.5678] },
  'Pickup 6': { name: 'Campus pickup 6 (south)', coords: [12.9081, 77.5662] },
  'Pickup 7': { name: 'Campus pickup 7 (north-west)', coords: [12.911, 77.5665] },
  'Pickup 8': { name: 'Campus pickup 8 (south)', coords: [12.9066, 77.5668] },
  'Pickup 9': { name: 'Campus pickup 9 (south-west)', coords: [12.9097, 77.5648] },
  'Pickup 10': { name: 'Campus pickup 10 (east)', coords: [12.9115, 77.569] },
};

const DEMO_STUDENTS = [
  { id: 'RO-101', name: 'Aarav', initials: 'AA', role: 'driver', pickup: CAMPUS_PICKUPS['Pickup 1'], destination: DESTINATIONS['Jayanagar 4th Block'], departure: '17:15', seats: 3, isSimulated: true },
  { id: 'RO-102', name: 'Riya', initials: 'RI', role: 'passenger', pickup: CAMPUS_PICKUPS['Pickup 5'], destination: DESTINATIONS['Jayanagar 3rd Block'], departure: '17:20', seats: 0, isSimulated: true },
  { id: 'RO-103', name: 'Karthik', initials: 'KA', role: 'driver', pickup: CAMPUS_PICKUPS['Pickup 3'], destination: DESTINATIONS['JP Nagar 7th Phase'], departure: '17:30', seats: 2, isSimulated: true },
  { id: 'RO-104', name: 'Ananya', initials: 'AN', role: 'passenger', pickup: CAMPUS_PICKUPS['Pickup 6'], destination: DESTINATIONS['JP Nagar 6th Phase'], departure: '17:25', seats: 0, isSimulated: true },
  { id: 'RO-105', name: 'Rahul', initials: 'RA', role: 'driver', pickup: CAMPUS_PICKUPS['Pickup 2'], destination: DESTINATIONS['BTM Layout'], departure: '17:10', seats: 2, isSimulated: true },
  { id: 'RO-106', name: 'Sneha', initials: 'SN', role: 'passenger', pickup: CAMPUS_PICKUPS['Pickup 4'], destination: DESTINATIONS['BTM 2nd Stage'], departure: '17:15', seats: 0, isSimulated: true },
  { id: 'RO-107', name: 'Aditya', initials: 'AD', role: 'driver', pickup: CAMPUS_PICKUPS['Pickup 7'], destination: DESTINATIONS['Banashankari'], departure: '17:35', seats: 3, isSimulated: true },
  { id: 'RO-108', name: 'Meera', initials: 'ME', role: 'passenger', pickup: CAMPUS_PICKUPS['Pickup 8'], destination: DESTINATIONS['Banashankari 3rd Stage'], departure: '17:30', seats: 0, isSimulated: true },
  { id: 'RO-109', name: 'Vikram', initials: 'VI', role: 'passenger', pickup: CAMPUS_PICKUPS['Pickup 9'], destination: DESTINATIONS['Electronic City'], departure: '17:40', seats: 0, isSimulated: true },
  { id: 'RO-110', name: 'Ishita', initials: 'IS', role: 'passenger', pickup: CAMPUS_PICKUPS['Pickup 10'], destination: DESTINATIONS['Koramangala'], departure: '17:20', seats: 0, isSimulated: true },
];

const FALLBACK_CIRCUITY_FACTOR = 1.35;

const MATCH_CONFIG = {
  maxDetourKm: 4.0,
  maxDestinationKm: 4.0,
  maxTimeDiffMin: 30,
  overlapRadiusKm: 0.3,
  minScore: 40,
};

const SCORE_WEIGHTS = { overlap: 0.3, detour: 0.25, destination: 0.2, direction: 0.15, time: 0.1 };
