export interface VehicleSpecs {
  engineType: string;
  power: string;
  torque: string;
  transmission: string;
  color: string;
  fuelSystem: string;
}

export interface AccidentRecord {
  date: string;
  description: string;
  severity: string;
}

export interface RecallRecord {
  campaignNumber: string;
  component: string;
  description: string;
  remedy: string;
}

export interface VinReport {
  vin: string;
  brand: string;
  model: string;
  year: number;
  displacement: string;
  origin: string;
  titleStatus: string;
  theftRecord: string;
  accidentHistory: AccidentRecord[];
  recallHistory: RecallRecord[];
  owners: number;
  mileage: number;
  lienCheck: string;
  specs: VehicleSpecs;
}
