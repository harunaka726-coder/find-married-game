export interface StageConfig {
  id: string;
  /** i18n key under stages.<id>.name */
  nameKey: string;
  handCount: number;
  marriedCount: number;
  timeLimitSec: number;
  background: number;
  decoyLevel: "light" | "normal" | "heavy";
  orientationChaos: number;
  scatter: boolean;
}

export const STAGES: StageConfig[] = [
  {
    id: "tutorial",
    nameKey: "stages.tutorial.name",
    handCount: 4,
    marriedCount: 1,
    timeLimitSec: 45,
    background: 0x121820,
    decoyLevel: "light",
    orientationChaos: 0.35,
    scatter: false,
  },
  {
    id: "train-1",
    nameKey: "stages.train1.name",
    handCount: 8,
    marriedCount: 2,
    timeLimitSec: 65,
    background: 0x0e141c,
    decoyLevel: "light",
    orientationChaos: 0.45,
    scatter: true,
  },
  {
    id: "train-2",
    nameKey: "stages.train2.name",
    handCount: 11,
    marriedCount: 3,
    timeLimitSec: 55,
    background: 0x0e141c,
    decoyLevel: "normal",
    orientationChaos: 0.7,
    scatter: true,
  },
  {
    id: "train-3",
    nameKey: "stages.train3.name",
    handCount: 15,
    marriedCount: 4,
    timeLimitSec: 48,
    background: 0x0e141c,
    decoyLevel: "heavy",
    orientationChaos: 0.9,
    scatter: true,
  },
  {
    id: "izakaya-1",
    nameKey: "stages.izakaya1.name",
    handCount: 10,
    marriedCount: 3,
    timeLimitSec: 60,
    background: 0x1a100e,
    decoyLevel: "normal",
    orientationChaos: 0.7,
    scatter: true,
  },
  {
    id: "izakaya-2",
    nameKey: "stages.izakaya2.name",
    handCount: 13,
    marriedCount: 4,
    timeLimitSec: 52,
    background: 0x1a100e,
    decoyLevel: "heavy",
    orientationChaos: 0.9,
    scatter: true,
  },
  {
    id: "izakaya-3",
    nameKey: "stages.izakaya3.name",
    handCount: 16,
    marriedCount: 5,
    timeLimitSec: 45,
    background: 0x1a100e,
    decoyLevel: "heavy",
    orientationChaos: 1,
    scatter: true,
  },
];

export const MAX_LIVES = 3;
