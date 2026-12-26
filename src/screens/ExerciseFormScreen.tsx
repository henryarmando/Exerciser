import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { KeyboardAvoidingView, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Screens } from '../App';
import {
  CATEGORIES,
  isComplete,
  missingFrom,
  TRACKING_TYPES,
  type ExerciseDraft,
  type TrackingType,
} from '../exercises/exercise';
import { useExercises } from '../exercises/useExercises';
import { Button } from '../look/Button';
import { TabScreen } from '../look/TabScreen';
import { categoryTints, fonts, ink, tints, useColors } from '../look/theme';
import { Words } from '../look/Words';

const BLANK: ExerciseDraft = { name: '', description: '', category: null, trackingTypes: [] };

const trackingLabels: Record<TrackingType, string> = { reps: 'Reps', time: 'Time', distance: 'Distance' };

/** Makes a new Exercise, or edits or deletes one. */
export function ExerciseFormScreen({ route, navigation }: NativeStackScreenProps<Screens, 'ExerciseForm'>) {
  const colors = useColors();
  const { bottom } = useSafeAreaInsets();
  const { exercises, add, change, remove } = useExercises();
  // Kept as it was, so the form doesn't change while it closes after deleting
  const [original] = useState(() => exercises.find((exercise) => exercise.id === route.params.exerciseId));
  const [draft, setDraft] = useState<ExerciseDraft>(original ?? BLANK);
  const [hasTriedToSave, setHasTriedToSave] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const edit = (changes: Partial<ExerciseDraft>) => setDraft({ ...draft, ...changes });
  const missing = missingFrom(draft);

  function saveExercise() {
    if (!isComplete(draft)) {
      setHasTriedToSave(true);
      return;
    }
    if (original) change(original.id, draft);
    else add(draft);
    navigation.goBack();
  }

  function toggle(type: TrackingType) {
    // Kept in one order, however they were tapped
    edit({
      trackingTypes: TRACKING_TYPES.filter((each) => draft.trackingTypes.includes(each) !== (each === type)),
    });
  }

  function deleteExercise(id: number) {
    navigation.goBack();
    remove(id);
  }

  const footer =
    original && isDeleting ? (
      <>
        <Words accessibilityRole="alert" size={17} weight="semiBold" style={styles.message}>
          Delete {original.name}? You can't undo this.
        </Words>
        <Button label="Delete" kind="main" onPress={() => deleteExercise(original.id)} />
        <Button label="Keep it" onPress={() => setIsDeleting(false)} />
      </>
    ) : (
      <>
        {hasTriedToSave && missing.length > 0 && (
          <Words accessibilityRole="alert" size={17} weight="semiBold" style={styles.message}>
            To save, add {inWords(missing)}.
          </Words>
        )}
        <Button label="Save" kind="main" onPress={saveExercise} />
      </>
    );

  const field = [styles.field, { backgroundColor: colors.softGround, color: colors.text }];
  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.fill, { backgroundColor: colors.ground }]}>
      <View style={[styles.fill, { paddingBottom: bottom + 14 }]}>
        <TabScreen
          title={original ? 'Edit' : 'New'}
          subtitle="Exercise"
          action={<Button label="Cancel" kind="header" onPress={navigation.goBack} />}
          footer={footer}
        >
          <Label>Name</Label>
          <TextInput
            accessibilityLabel="Name"
            value={draft.name}
            onChangeText={(name) => edit({ name })}
            maxLength={60}
            maxFontSizeMultiplier={1.4}
            autoCapitalize="sentences"
            style={field}
          />
          <Label>Description (optional)</Label>
          <TextInput
            accessibilityLabel="Description"
            value={draft.description}
            onChangeText={(description) => edit({ description })}
            maxLength={500}
            maxFontSizeMultiplier={1.4}
            multiline
            style={[field, styles.description]}
          />
          <Label>Category</Label>
          <View style={styles.choices} accessibilityRole="radiogroup">
            {CATEGORIES.map((category) => (
              <Choice
                key={category}
                role="radio"
                label={category}
                tint={categoryTints[category]}
                isChosen={draft.category === category}
                onPress={() => edit({ category })}
              />
            ))}
          </View>
          <Label>Track it by</Label>
          <View style={styles.choices}>
            {TRACKING_TYPES.map((type) => (
              <Choice
                key={type}
                role="checkbox"
                label={trackingLabels[type]}
                tint={tints.chest}
                isChosen={draft.trackingTypes.includes(type)}
                onPress={() => toggle(type)}
              />
            ))}
          </View>
          {original && !isDeleting && (
            <View style={styles.delete}>
              <Button label="Delete exercise" onPress={() => setIsDeleting(true)} />
            </View>
          )}
        </TabScreen>
      </View>
    </KeyboardAvoidingView>
  );
}

function Label({ children }: { children: string }) {
  return (
    <Words size={17} weight="bold" style={styles.label}>
      {children}
    </Words>
  );
}

interface ChoiceProps {
  role: 'radio' | 'checkbox';
  label: string;
  tint: string;
  isChosen: boolean;
  onPress(): void;
}

function Choice({ role, label, tint, isChosen, onPress }: ChoiceProps) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={label}
      accessibilityState={{ checked: isChosen }}
      onPress={onPress}
      style={[styles.choice, { backgroundColor: isChosen ? tint : colors.softGround }]}
    >
      <Words size={17} weight={isChosen ? 'bold' : 'medium'} color={isChosen ? ink : colors.text}>
        {isChosen ? `✓ ${label}` : label}
      </Words>
    </Pressable>
  );
}

/** "a name", "a name and a category", "a name, a category and a way to track it" */
function inWords(items: string[]) {
  const last = items[items.length - 1];
  return items.length === 1 ? last : `${items.slice(0, -1).join(', ')} and ${last}`;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  label: { marginTop: 18, marginBottom: 8, marginLeft: 4 },
  field: { minHeight: 56, borderRadius: 28, paddingHorizontal: 22, fontSize: 19, fontFamily: fonts.medium },
  description: { minHeight: 92, paddingVertical: 16, fontSize: 17, textAlignVertical: 'top' },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  choice: { minHeight: 48, borderRadius: 24, paddingHorizontal: 20, justifyContent: 'center' },
  message: { textAlign: 'center' },
  delete: { marginTop: 32 },
});
