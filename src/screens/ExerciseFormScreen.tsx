import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Screens } from '../App';
import {
  CATEGORIES,
  isComplete,
  missingFrom,
  TRACKING_TYPES,
  trackingLabels,
  type ExerciseDraft,
  type TrackingType,
} from '../exercises/exercise';
import { useExercises } from '../exercises/useExercises';
import { Button } from '../look/Button';
import { Choice, Choices, Field, FormScreen, Label, Missing } from '../look/Form';
import { categoryTints, tints } from '../look/theme';
import { Words } from '../look/Words';

const BLANK: ExerciseDraft = { name: '', description: '', category: null, trackingTypes: [] };

/** Makes a new Exercise, or edits or deletes one. */
export function ExerciseFormScreen({ route, navigation }: NativeStackScreenProps<Screens, 'ExerciseForm'>) {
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
        <Words accessibilityRole="alert" accessibilityLiveRegion="polite" size={17} weight="semiBold" style={styles.message}>
          Delete {original.name}? You can't undo this.
        </Words>
        <Button label="Delete" kind="main" onPress={() => deleteExercise(original.id)} />
        <Button label="Keep it" onPress={() => setIsDeleting(false)} />
      </>
    ) : (
      <>
        {hasTriedToSave && <Missing items={missing} />}
        <Button label="Save" kind="main" onPress={saveExercise} />
      </>
    );

  return (
    <FormScreen
      title={original ? 'Edit exercise' : 'New exercise'}
      subtitle={original?.name ?? 'For your library'}
      onCancel={navigation.goBack}
      footer={footer}
    >
      <Label>Name</Label>
      <Field
        accessibilityLabel="Name"
        value={draft.name}
        onChangeText={(name) => edit({ name })}
        maxLength={60}
        autoCapitalize="sentences"
      />
      <Label>Description (optional)</Label>
      <Field
        accessibilityLabel="Description"
        value={draft.description}
        onChangeText={(description) => edit({ description })}
        maxLength={500}
        multiline
        style={styles.description}
      />
      <Label>Category</Label>
      <Choices>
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
      </Choices>
      <Label>Track it by</Label>
      <View style={styles.trackingTypes}>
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
        <View style={styles.more}>
          <Button
            label="Goals and progress"
            onPress={() => navigation.navigate('ExerciseReport', { exerciseId: original.id })}
          />
          <Button label="Delete exercise" onPress={() => setIsDeleting(true)} />
        </View>
      )}
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  description: { minHeight: 92, paddingVertical: 16, fontSize: 17, textAlignVertical: 'top' },
  trackingTypes: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  message: { textAlign: 'center' },
  more: { marginTop: 32, gap: 12 },
});
