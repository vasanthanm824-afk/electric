import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const CSV_PATH = path.join(ROOT, 'data', 'products.csv');
const REF_SQL_PATH = path.join(ROOT, 'supabase', 'insert_reference_images.sql');

const BEST_NAMES = {
  'ELEC-0001': 'FR PVC Insulated Copper House Wire 1.0 sq mm',
  'ELEC-0002': 'FR PVC Insulated Copper House Wire 1.5 sq mm',
  'ELEC-0003': 'FR PVC Insulated Copper House Wire 2.5 sq mm',
  'ELEC-0004': 'FR PVC Insulated Copper House Wire 4.0 sq mm',
  'ELEC-0005': 'FR PVC Insulated Copper House Wire 6.0 sq mm',
  'ELEC-0006': 'FRLS Flame-Retardant Copper House Wire 1.0 sq mm',
  'ELEC-0007': 'FRLS Flame-Retardant Copper House Wire 1.5 sq mm',
  'ELEC-0008': 'FRLS Flame-Retardant Copper House Wire 2.5 sq mm',
  'ELEC-0009': '2-Core Flexible Multistrand Copper Cable (1.5 sq mm)',
  'ELEC-0010': '3-Core Flexible Multistrand Copper Cable (2.5 sq mm)',

  'ELEC-0011': '1-Module 1-Way Modular Electrical Switch',
  'ELEC-0012': '2-Module 1-Way Modular Electrical Switch',
  'ELEC-0013': '1-Module 2-Way Modular Staircase Switch',
  'ELEC-0014': '16A Heavy-Duty Power Modular Switch',
  'ELEC-0015': '6A 3-Pin Modular Power Socket',
  'ELEC-0016': '16A 3-Pin Heavy-Duty Modular Socket',
  'ELEC-0017': 'Modular Doorbell Bell-Push Switch',
  'ELEC-0018': 'Modular Ceiling Fan Speed Regulator',
  'ELEC-0019': 'Modular USB Wall Charging Socket',
  'ELEC-0020': 'Modular Blank Switchboard Filler Plate',

  'ELEC-0021': 'Single-Pole Miniature Circuit Breaker (SP MCB) 6A',
  'ELEC-0022': 'Single-Pole Miniature Circuit Breaker (SP MCB) 10A',
  'ELEC-0023': 'Single-Pole Miniature Circuit Breaker (SP MCB) 16A',
  'ELEC-0024': 'Single-Pole Miniature Circuit Breaker (SP MCB) 20A',
  'ELEC-0025': 'Single-Pole Miniature Circuit Breaker (SP MCB) 32A',
  'ELEC-0026': 'Double-Pole Miniature Circuit Breaker (DP MCB) 32A',
  'ELEC-0027': 'Triple-Pole Miniature Circuit Breaker (TP MCB) 40A',
  'ELEC-0028': '2-Pole Residual Current Circuit Breaker (RCCB) 40A 30mA',
  'ELEC-0029': '4-Pole Residual Current Circuit Breaker (RCCB) 63A 30mA',
  'ELEC-0030': '8-Way SPN Distribution Board Enclosure',

  'ELEC-0031': '9W Standard LED Light Bulb',
  'ELEC-0032': '12W High-Efficiency LED Light Bulb',
  'ELEC-0033': '15W High-Output LED Light Bulb',
  'ELEC-0034': '20W Linear LED Batten Light',
  'ELEC-0035': '22W Linear LED Tube Light Batten',
  'ELEC-0036': '6W Round Recessed LED Ceiling Panel Light',
  'ELEC-0037': '12W Round Recessed LED Ceiling Panel Light',
  'ELEC-0038': '15W Recessed Ceiling LED Downlight',
  'ELEC-0039': '50W Outdoor Waterproof LED Floodlight',
  'ELEC-0040': '50W Outdoor Pole-Mount LED Street Light',

  'ELEC-0041': '1200 mm Residential Ceiling Fan',
  'ELEC-0042': '900 mm Compact Ceiling Fan',
  'ELEC-0043': '1200 mm Energy-Efficient BLDC Ceiling Fan',
  'ELEC-0044': '1200 mm Decorative Indoor Ceiling Fan',
  'ELEC-0045': '400 mm Wall-Mounted Cooling Fan',
  'ELEC-0046': '400 mm Portable Table Cooling Fan',
  'ELEC-0047': '150 mm Kitchen & Bathroom Exhaust Fan',
  'ELEC-0048': '200 mm Heavy-Duty Exhaust Ventilation Fan',
  'ELEC-0049': '400 mm Portable Pedestal Stand Fan',
  'ELEC-0050': '2.5 MFD Ceiling Fan Motor Capacitor',

  'ELEC-0051': '20 mm Rigid PVC Electrical Conduit Pipe',
  'ELEC-0052': '25 mm Rigid PVC Electrical Conduit Pipe',
  'ELEC-0053': '20 mm Flexible PVC Electrical Conduit',
  'ELEC-0054': '20 mm PVC Electrical Conduit Bend Fitting',
  'ELEC-0055': '20 mm PVC Conduit Socket Coupler',
  'ELEC-0056': '4-Way PVC Conduit Junction Box',
  'ELEC-0057': '20 mm PVC Conduit Inspection Bend',
  'ELEC-0058': '20 mm PVC Conduit Mounting Saddles',
  'ELEC-0059': '200 mm Nylon Cable Ties Assorted Pack',
  'ELEC-0060': 'Assorted Electrical Cable Entry Glands',

  'ELEC-0061': '6A 2-Pin Electrical Plug Top',
  'ELEC-0062': '6A 3-Pin Standard Electrical Plug Top',
  'ELEC-0063': '16A 3-Pin Heavy-Duty Power Plug Top',
  'ELEC-0064': '6A 3-Socket Electrical Extension Board',
  'ELEC-0065': '6A 4-Socket Electrical Extension Board',
  'ELEC-0066': '16A Heavy-Duty Power Extension Strip',
  'ELEC-0067': 'Universal Travel Power Plug Adapter',
  'ELEC-0068': 'PVC 2-Pin Appliance Plug Top',
  'ELEC-0069': 'Multi-Outlet Electrical Socket Plug Adapter',
  'ELEC-0070': '16A Heavy-Duty Industrial Rubber Power Plug',

  'ELEC-0071': '25 MFD Single-Phase Motor Run Capacitor',
  'ELEC-0072': '36 MFD Single-Phase Motor Run Capacitor',
  'ELEC-0073': '3-Core Submersible Flat Pump Cable',
  'ELEC-0074': 'Automatic Water-Level Float Switch',
  'ELEC-0075': '1 HP Single-Phase Electrical Motor Starter',
  'ELEC-0076': '2 HP Electrical Motor Starter',
  'ELEC-0077': '3 HP Direct-On-Line (DOL) Motor Starter',
  'ELEC-0078': 'Automatic Water Pump Pressure Switch',
  'ELEC-0079': 'Electrical Water Pump Control Panel',
  'ELEC-0080': 'Submersible Borewell Pump Control Box',

  'ELEC-0081': '1 kVA Automatic Voltage Stabilizer',
  'ELEC-0082': '2 kVA Heavy-Duty Voltage Stabilizer',
  'ELEC-0083': 'Digital Voltage Monitoring & Protection Relay',
  'ELEC-0084': '40A Single-Phase Manual Changeover Switch',
  'ELEC-0085': '63A Three-Phase Main Changeover Switch',
  'ELEC-0086': '9A Industrial Power Contactor',
  'ELEC-0087': '18A Industrial Power Contactor',
  'ELEC-0088': 'Industrial Thermal Overload Protection Relay',
  'ELEC-0089': 'Programmable Digital Control Timer Switch',
  'ELEC-0090': 'Three-Phase Phase Failure Protection Relay',

  'ELEC-0091': '12-Way SPN Distribution Panel Busbar',
  'ELEC-0092': '12-Way TPN Three-Phase Distribution Busbar',
  'ELEC-0093': '12-Way Panel Wiring Neutral Terminal Link',
  'ELEC-0094': '12-Way Panel Wiring Earth Terminal Link',
  'ELEC-0095': '1-Metre Control Panel Mounting DIN Rail',
  'ELEC-0096': '2.5 sq mm DIN-Rail Panel Terminal Block',
  'ELEC-0097': '6 sq mm DIN-Rail Panel Terminal Block',
  'ELEC-0098': 'Electrical Enclosure Panel Cooling Fan',
  'ELEC-0099': 'Red Control Panel Indicator Lamp',
  'ELEC-0100': 'Green Control Panel Push Button Switch',

  'ELEC-0101': '1.2 m Copper-Bonded Earthing Electrode Rod',
  'ELEC-0102': 'Galvanized Iron (GI) Earthing Electrode',
  'ELEC-0103': 'Conductive Earthing Backfill Enhancement Compound',
  'ELEC-0104': '25 x 3 mm Copper Earthing & Bonding Strip',
  'ELEC-0105': '25 x 3 mm GI Earthing & Bonding Strip',
  'ELEC-0106': 'Lightning Protection Arrester Air Terminal',
  'ELEC-0107': 'Earthing Pit Inspection Chamber Cover',
  'ELEC-0108': 'Earthing Electrode & Conductor Ground Clamp',
  'ELEC-0109': '6 sq mm Green Insulated Copper Earth Wire',
  'ELEC-0110': 'Digital Earth Ground Resistance Tester',

  'ELEC-0111': 'Handheld Digital Electrical Multimeter',
  'ELEC-0112': 'Digital Current Measurement Clamp Meter',
  'ELEC-0113': 'Non-Contact AC Voltage Detector Pen',
  'ELEC-0114': '500V Insulation Resistance Tester',
  'ELEC-0115': 'Precision Electrician Wire Stripper Tool',
  'ELEC-0116': 'Heavy-Duty Electrical Cable Cutter',
  'ELEC-0117': 'Modular Terminal Lug Crimping Tool',
  'ELEC-0118': 'Insulated Electrician Screwdriver Tool Set',
  'ELEC-0119': 'Electrician Line Tester Screwdriver',
  'ELEC-0120': 'Digital Illumination Lux Meter',

  'ELEC-0121': '63A 3-Pole Moulded Case Circuit Breaker (MCCB)',
  'ELEC-0122': '100A 3-Pole Moulded Case Circuit Breaker (MCCB)',
  'ELEC-0123': '160A 4-Pole Moulded Case Circuit Breaker (MCCB)',
  'ELEC-0124': '25A Industrial AC Power Contactor',
  'ELEC-0125': '40A Industrial AC Power Contactor',
  'ELEC-0126': 'Contactor Add-On Auxiliary Contact Block',
  'ELEC-0127': '9–13A Industrial Thermal Overload Relay',
  'ELEC-0128': 'Industrial Control Push Button Station',
  'ELEC-0129': 'Panel-Mount Rotary Selector Control Switch',
  'ELEC-0130': '32A High Rupturing Capacity (HRC) Fuse Link',

  'ELEC-0131': 'Cat6 UTP Unshielded Twisted-Pair Network Cable',
  'ELEC-0132': '1 m Cat6 Ethernet Network Patch Cord',
  'ELEC-0133': 'Cat6 RJ45 Modular Crimp Connector Pack',
  'ELEC-0134': 'Cat6 RJ45 Network Keystone Jack Module',
  'ELEC-0135': 'Modular Data & Network Wall Faceplate',
  'ELEC-0136': '2-Pair Indoor Telephone Communication Cable',
  'ELEC-0137': 'RG6 Coaxial RF & TV Signal Cable',
  'ELEC-0138': 'Coaxial RF & TV Antenna Signal Splitter',
  'ELEC-0139': '8-Port Desktop Ethernet Network Switch',
  'ELEC-0140': 'PVC Low-Voltage Network & Data Wiring Duct',

  'ELEC-0141': 'Wired Electronic Electrical Doorbell Chime',
  'ELEC-0142': 'Wireless Home Doorbell Chime Kit',
  'ELEC-0143': 'Home Video Door Phone Intercom Kit',
  'ELEC-0144': 'PIR Occupancy & Motion Sensor Switch',
  'ELEC-0145': 'Rechargeable LED Emergency Backup Light',
  'ELEC-0146': 'Fire Alarm System Smoke Detector',
  'ELEC-0147': '12V DC CCTV Camera Power Supply',
  'ELEC-0148': 'Security System Alarm Siren Hooter',
  'ELEC-0149': 'Magnetic Door & Window Alarm Contact Sensor',
  'ELEC-0150': 'CCTV Camera Mounting Junction Box',

  'ELEC-0151': '1.5 kW Electric Immersion Water Heater Rod',
  'ELEC-0152': '3 kW Instant Electric Water Heater Geyser',
  'ELEC-0153': '15-Litre Electric Storage Water Heater Geyser',
  'ELEC-0154': '1000W Indoor Electric Room Heater',
  'ELEC-0155': '1.5-Litre Electric Water Kettle',
  'ELEC-0156': '1000W Electric Clothes Iron',
  'ELEC-0157': 'Replacement Kitchen Chimney & Exhaust Hood Motor',
  'ELEC-0158': 'Water Geyser Replacement Heating Element',
  'ELEC-0159': 'Water Geyser Pressure-Relief Safety Valve',
  'ELEC-0160': 'Heavy-Duty Molded Appliance Power Supply Cord',

  'ELEC-0161': '100W Solar Photovoltaic (PV) Panel Module',
  'ELEC-0162': '200W Solar Photovoltaic (PV) Panel Module',
  'ELEC-0163': '20A Solar Panel Charge Controller',
  'ELEC-0164': '4 sq mm Solar DC Photovoltaic Cable',
  'ELEC-0165': 'Solar PV MC4 Connector Pair',
  'ELEC-0166': '1 kVA Off-Grid Solar Power Inverter',
  'ELEC-0167': '30W Integrated Solar LED Street Light',
  'ELEC-0168': '900VA Home Power Backup UPS System',
  'ELEC-0169': '1.5 kVA Sine-Wave Home Inverter',
  'ELEC-0170': '150Ah Deep-Cycle Solar Backup Battery',

  'ELEC-0171': '100Ah Tubular Inverter Battery',
  'ELEC-0172': '150Ah Heavy-Duty Tubular Inverter Battery',
  'ELEC-0173': '12V 7Ah Sealed Maintenance-Free (SMF) Battery',
  'ELEC-0174': '12V 26Ah Sealed Maintenance-Free (SMF) Battery',
  'ELEC-0175': 'Battery Terminal Clamp & Connector Set',
  'ELEC-0176': '25 sq mm Copper Battery Interconnect Cable',
  'ELEC-0177': 'UPS Mains Input Power Supply Cable',
  'ELEC-0178': 'UPS Backup Output Power Socket',
  'ELEC-0179': 'Inverter Battery Distilled Water Top-Up Bottle',
  'ELEC-0180': 'Heavy-Duty Inverter & Battery Storage Stand Rack',

  'ELEC-0181': 'PVC Electrical Insulation Tape Roll',
  'ELEC-0182': 'Assorted Heat-Shrink Insulation Tubing Pack',
  'ELEC-0183': 'Electrical Grade Soldering Wire Roll',
  'ELEC-0184': '6 sq mm Copper Cable Lug Terminal Pack',
  'ELEC-0185': '16 sq mm Heavy-Duty Copper Cable Lug Pack',
  'ELEC-0186': 'Wire-End Insulated Ferrule Assortment Pack',
  'ELEC-0187': 'PVC Conductor Identification & Insulation Sleeves',
  'ELEC-0188': 'Wall Plug & Mounting Screw Fastener Kit',
  'ELEC-0189': 'Electrical Contact Cleaner Maintenance Spray',
  'ELEC-0190': 'Electrical Panel Wire & Cable Marker Set',

  'ELEC-0191': '12W Outdoor LED Garden Pathway Light',
  'ELEC-0192': '15W Indoor/Outdoor LED Bulkhead Light',
  'ELEC-0193': '50W Commercial LED Canopy Ceiling Light',
  'ELEC-0194': '100W Industrial LED High-Bay Luminaire',
  'ELEC-0195': '150W Industrial LED High-Bay Luminaire',
  'ELEC-0196': '10W Outdoor Solar LED Wall Light',
  'ELEC-0197': 'Flexible Outdoor LED Rope Light',
  'ELEC-0198': 'Linear LED Tube Light Mounting Batten Fixture',
  'ELEC-0199': 'Outdoor Street Light Pole Mounting Bracket',
  'ELEC-0200': 'IP65 Weatherproof Outdoor Electrical Junction Box',
};

function parseCsvLine(line) {
  const out = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

function csvCell(v) {
  const s = v === null || v === undefined ? '' : String(v);
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

const rawCsv = fs.readFileSync(CSV_PATH, 'utf8').replace(/^\uFEFF/, '');
const lines = rawCsv.split(/\r?\n/).filter((l) => l.trim().length > 0);
const header = lines[0];
let updatedCsv = 0;
const nextLines = [header];

for (let i = 1; i < lines.length; i += 1) {
  const cols = parseCsvLine(lines[i]);
  const sku = (cols[0] ?? '').trim();
  const bestName = BEST_NAMES[sku];
  if (!bestName) {
    throw new Error(`Missing BEST_NAMES mapping for SKU: ${sku}`);
  }
  cols[2] = bestName;
  updatedCsv += 1;
  nextLines.push(cols.map(csvCell).join(','));
}

fs.writeFileSync(CSV_PATH, nextLines.join('\n') + '\n', 'utf8');

// Also keep insert_reference_images.sql alt texts synchronized with BEST_NAMES
if (fs.existsSync(REF_SQL_PATH)) {
  const refRaw = fs.readFileSync(REF_SQL_PATH, 'utf8');
  const refLines = refRaw.split(/\r?\n/);
  let updatedAlt = 0;
  const nextRefLines = refLines.map((line) => {
    const m = line.match(
      /^(\s*\(\(select id from products where sku='(ELEC-\d+)'\),\s*'[^']*',\s*'[^']*',\s*)'(?:[^']|'')*'(,\s*\d+,\s*'[^']*',\s*'[^']*',\s*'[^']*'\),?\s*)$/
    );
    if (!m) return line;
    const [, prefix, sku, suffix] = m;
    const bestName = BEST_NAMES[sku];
    if (!bestName) return line;
    updatedAlt += 1;
    return `${prefix}'${bestName.replace(/'/g, "''")}'${suffix}`;
  });
  fs.writeFileSync(REF_SQL_PATH, nextRefLines.join('\n'), 'utf8');
  console.log(`Updated ${updatedCsv} CSV product names and ${updatedAlt} reference image alt texts.`);
} else {
  console.log(`Updated ${updatedCsv} CSV product names.`);
}
