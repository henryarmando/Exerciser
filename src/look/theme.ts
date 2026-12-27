import type { Category } from '../exercises/exercise';
import { useAppearance } from '../phone/PhoneContext';

/** The Modern look. See docs/design and the spec. */
export const coral = '#ff6a4d';
export const ink = '#1c1210';

export const tints = {
  chest: '#ffd9d0',
  abdomen: '#ffe9a8',
  legs: '#cfe6ff',
  arms: '#e3dafc',
  cardio: '#c9efdc',
};

export const categoryTints: Record<Category, string> = {
  Chest: tints.chest,
  Legs: tints.legs,
  Arms: tints.arms,
  Cardio: tints.cardio,
  Abdomen: tints.abdomen,
};

export const fonts = {
  medium: 'Onest_500Medium',
  semiBold: 'Onest_600SemiBold',
  bold: 'Onest_700Bold',
};

const light = {
  ground: '#ffffff',
  text: ink,
  quietText: '#6b5a55',
  softGround: '#f6eeeb',
  handle: '#8d7a74',
  restLine: '#eadfdb',
  selectedTab: tints.chest,
  selectedTabText: ink,
  timer: {
    ground: coral,
    text: ink,
    arc: '#ffffff',
    track: '#f0553a',
    mainButton: ink,
    mainButtonText: '#ffffff',
    button: tints.chest,
    buttonText: ink,
  },
};

const dark: typeof light = {
  ground: ink,
  text: '#fff4f0',
  quietText: '#c9b5ae',
  softGround: '#33231f',
  handle: '#a8938c',
  restLine: '#4d3a34',
  selectedTab: coral,
  selectedTabText: ink,
  timer: {
    ground: ink,
    text: '#fff4f0',
    arc: coral,
    track: '#4d3a34',
    mainButton: coral,
    mainButtonText: ink,
    button: '#33231f',
    buttonText: '#fff4f0',
  },
};

export function useColors() {
  return useAppearance().darkMode ? dark : light;
}
