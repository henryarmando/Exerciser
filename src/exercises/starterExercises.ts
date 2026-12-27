import type { Category, Exercise, TrackingType } from './exercise';

type Starter = [name: string, trackingTypes: TrackingType[], description: string];

const starters: Record<Category, Starter[]> = {
  Chest: [
    ['Push-ups', ['reps', 'time'], 'Lower your chest to the floor and push back up, keeping your body straight.'],
    ['Incline push-ups', ['reps', 'time'], 'Push-ups with your hands on a bench or step, which makes them easier.'],
    ['Bench press', ['reps'], 'Lie on a bench, lower the bar to your chest and press it up.'],
    ['Dumbbell press', ['reps'], 'Lie on a bench and press a dumbbell up in each hand.'],
    ['Chest fly', ['reps'], 'Lie on a bench, open your arms wide with a dumbbell in each hand, then bring them together.'],
  ],
  Legs: [
    ['Squats', ['reps', 'time'], 'Sit back and down until your thighs are level, then stand up.'],
    ['Lunges', ['reps', 'time'], 'Step forward, lower your back knee towards the floor, then step back.'],
    ['Glute bridges', ['reps', 'time'], 'Lie on your back with your knees bent and lift your hips.'],
    ['Calf raises', ['reps', 'time'], 'Rise onto your toes, then lower your heels slowly.'],
    ['Wall sit', ['time'], 'Hold a sitting position with your back flat against a wall.'],
  ],
  Arms: [
    ['Bicep curls', ['reps'], 'Curl the weights up to your shoulders, keeping your elbows still.'],
    ['Hammer curls', ['reps'], 'Bicep curls with your palms facing each other.'],
    ['Shoulder press', ['reps'], 'Press the weights from your shoulders to above your head.'],
    ['Tricep dips', ['reps', 'time'], 'With your hands on a bench behind you, bend your elbows and push back up.'],
    ['Pull-ups', ['reps'], 'Hang from a bar and pull yourself up until your chin is above it.'],
  ],
  Cardio: [
    ['Run', ['distance', 'time'], 'Outdoors or on a treadmill.'],
    ['Walk', ['distance', 'time'], 'At a pace that warms you up.'],
    ['Cycle', ['distance', 'time'], 'Outdoors or on an exercise bike.'],
    ['Jumping jacks', ['reps', 'time'], 'Jump your feet apart as your arms go up, then back together.'],
    ['Jump rope', ['reps', 'time'], 'Skip with a rope, landing lightly on your toes.'],
  ],
  Abdomen: [
    ['Sit-ups', ['reps', 'time'], 'Lie on your back with your knees bent and sit all the way up.'],
    ['Crunches', ['reps', 'time'], 'Lie on your back with your knees bent and lift only your shoulders.'],
    ['Plank', ['time'], 'Hold your body straight on your forearms and toes.'],
    ['Leg raises', ['reps', 'time'], 'Lie on your back and raise your straight legs, then lower them slowly.'],
    ['Mountain climbers', ['reps', 'time'], 'From a push-up position, drive one knee forward at a time.'],
  ],
};

/** Added once, when the library is first made. After that they are Exercises like any other. */
export const starterExercises: Exercise[] = Object.entries(starters)
  .flatMap(([category, list]) => list.map((starter) => ({ category: category as Category, starter })))
  .map(({ category, starter: [name, trackingTypes, description] }, index) => ({
    id: index + 1,
    name,
    description,
    category,
    trackingTypes,
  }));
