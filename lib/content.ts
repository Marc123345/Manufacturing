// All copy in one place. FORGE is a fictional company; nothing here is a specification or a claim.
export const NAV = [
  { href: '/technology', label: 'Technology' },
  { href: '/systems', label: 'Systems' },
  { href: '/applications', label: 'Applications' },
  { href: '/materials', label: 'Materials' },
  { href: '/company', label: 'Company' },
];

export const CHAPTERS = [
  { id: 'overview', n: '01', name: 'Overview', range: [0, 0.12] },
  { id: 'material', n: '02', name: 'Material', range: [0.12, 0.25] },
  { id: 'process', n: '03', name: 'Process', range: [0.25, 0.4] },
  { id: 'formation', n: '04', name: 'Formation', range: [0.4, 0.58] },
  { id: 'precision', n: '05', name: 'Precision', range: [0.58, 0.72] },
  { id: 'systems', n: '06', name: 'Systems', range: [0.72, 0.87] },
  { id: 'deployment', n: '07', name: 'Deployment', range: [0.87, 1] },
] as const;

export const MATERIALS = {
  aluminium: {
    name: 'Aluminium', color: '#cfd2d4', rough: 0.34, metal: 1,
    line: 'Light, conductive and easy to finish.',
    body: 'Aluminium powders deform readily on impact, which makes them a common starting point for cold spray. Typical interest: lightweight housings, repairs to worn aluminium parts, corrosion-protective layers.',
  },
  copper: {
    name: 'Copper', color: '#c27b4e', rough: 0.3, metal: 1,
    line: 'Thermal and electrical conductor.',
    body: 'Copper is ductile, so particles bond well in the solid state and keep much of their conductivity. Typical interest: heat exchange surfaces, electrical contacts, conductive coatings.',
  },
  steel: {
    name: 'Stainless steel', color: '#b4b7ba', rough: 0.28, metal: 1,
    line: 'Hard wearing and corrosion resistant.',
    body: 'Stainless steel needs more energy to deform than softer metals, so it is a demanding but widely studied cold spray material. Typical interest: wear surfaces, pump and valve components, structural repairs.',
  },
} as const;

export const PROCESS_NOTES = {
  feed: { title: 'Material feed', body: 'Metal powder is metered from the material management module and carried to the head in a controlled gas stream. It enters the nozzle through the powder injector on the centre line.' },
  accel: { title: 'Particle acceleration', body: 'Heated, pressurised gas expands through a converging and diverging nozzle. The particles are carried with it and accelerate along the barrel. They are heated far less than in welding or melting processes.' },
  deposit: { title: 'Surface deposition', body: 'On impact the particles deform plastically and bond to the surface and to each other. Material builds up in the solid state, pass after pass, while the robot and the rotary platform move the part beneath the jet.' },
} as const;

export const INSPECT_NOTES = {
  bore: { title: 'Machined bore', body: 'The bore and keyway are machined after deposition so the part locates accurately on its shaft.' },
  blade: { title: 'Curved blade geometry', body: 'Deposition builds the blades close to final shape. Finishing removes the allowance and refines the curved surfaces.' },
  mount: { title: 'Finished mounting surface', body: 'Flat locating faces on the hub are finish machined, so the component seats square in its assembly.' },
  structure: { title: 'Material structure', body: 'The deposit is built from many deformed particles. Inspection checks the structure before a part returns to service.' },
} as const;

export const M1_PARTS = {
  deposition: { title: 'Deposition assembly', body: 'Directs material towards the workpiece.', detail: 'The deposition head carries the nozzle, the powder injector and the gas connection. It is mounted on the robot flange so it can be removed for service.' },
  robot: { title: 'Robotic positioning', body: 'Controls movement throughout the build.', detail: 'A four-axis arm holds the head at a controlled distance and angle from the surface while it traces the build path.' },
  platform: { title: 'Work platform', body: 'Supports and positions the component.', detail: 'A rotary table turns the part beneath the head, so the arm only has to move across it. The fixture and substrate plate lift out as one unit.' },
  material: { title: 'Material management', body: 'Organises material delivery.', detail: 'Sealed powder canisters, a metering feeder and a single feed line into the enclosure. Canisters change without opening the build area.' },
  control: { title: 'Control interface', body: 'Provides operator access and monitoring.', detail: 'A swing-arm operator screen beside the door, with the emergency stop and key switch within reach.' },
  enclosure: { title: 'Protective enclosure', body: 'Separates the manufacturing area from the surrounding workspace.', detail: 'Powder-coated steel panels on an aluminium frame, with smoked safety glass and a single front door for loading.' },
} as const;

export const APPLICATIONS = [
  { id: 'mining', name: 'Mining', img: '/images/app-mining.jpg', challenge: 'When a critical component becomes unavailable, the distance between a mine and its suppliers can become a significant operational challenge.', idea: 'Explore how localised manufacturing could support maintenance teams with worn pump, slurry and wear components.' },
  { id: 'energy', name: 'Energy', img: '/images/app-energy.jpg', challenge: 'Generation and transmission sites are often remote, and older equipment can outlive its original supply chain.', idea: 'Explore how restoring worn surfaces on site could keep legacy equipment in service.' },
  { id: 'aerospace', name: 'Aerospace', img: '/images/app-aerospace.jpg', challenge: 'Aircraft on the ground are expensive, and many repairs wait on parts that move through long, controlled supply chains.', idea: 'Explore how solid-state deposition is studied for dimensional restoration of worn components.' },
  { id: 'marine', name: 'Marine', img: '/images/app-marine.jpg', challenge: 'At sea or in port, a vessel cannot always wait for a replacement part to be shipped to it.', idea: 'Explore how a containerised system could support repair work in ports and on offshore assets.' },
  { id: 'manufacturing', name: 'Industrial manufacturing', img: '/images/app-manufacturing.jpg', challenge: 'A single worn tool or fixture can stop a production line while a replacement is sourced.', idea: 'Explore how building up worn tooling locally could shorten the wait for a replacement.' },
  { id: 'infrastructure', name: 'Infrastructure', img: '/images/app-infrastructure.jpg', challenge: 'Water, rail and transport networks depend on equipment spread across wide areas, far from workshops.', idea: 'Explore how mobile manufacturing could bring repair capability to where the asset is.' },
] as const;

export const CONCEPT_NOTE = 'FORGE is an independent, fictional design concept by Marc Friedman. It is not a real company. The systems, materials and processes shown are illustrative and are not specifications, certifications or performance claims.';
