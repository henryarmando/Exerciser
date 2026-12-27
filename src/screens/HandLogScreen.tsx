import type { NavigationAction } from '@react-navigation/native';
import { usePreventRemove } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useAmounts } from '../amounts/useAmounts';
import type { Screens } from '../App';
import { useExercises } from '../exercises/useExercises';
import { Button } from '../look/Button';
import { AmountFields, FormScreen, Missing } from '../look/Form';
import { useColors } from '../look/theme';
import { Words } from '../look/Words';
import { dateInWords } from '../plan/day';
import { usePlan } from '../plan/usePlan';
import { asPlanned, estimateDuration } from '../session/handLog';
import type { SessionExercise } from '../session/session';
import { useHandLog } from '../session/useHandLog';
import { useSettings } from '../settings/useSettings';
import { ResultRow } from './DayResults';

/**
 * Logs what was done on a day without the app, or edits or deletes that. It goes on belonging to
 * the day it was opened for, even past midnight.
 */
export function HandLogScreen({ route, navigation }: NativeStackScreenProps<Screens, 'HandLog'>) {
  const { day, slot, changed } = route.params;
  const colors = useColors();
  const { settings } = useSettings();
  const { find } = useExercises();
  const { workout } = usePlan(day, slot);
  const { logged, log, remove, newId } = useHandLog(day, slot);
  const { amountFrom, textsFor } = useAmounts();
  // Kept as they were, so the form doesn't change while it closes
  const [original] = useState(logged);
  const [planned] = useState(() => workout?.items ?? []);

  const [items, setItems] = useState<SessionExercise[]>(
    () =>
      original?.items.filter((item) => item.kind === 'exercise') ??
      planned.flatMap((item) => (item.kind === 'exercise' ? [asPlanned(item, find(item.exerciseId))] : [])),
  );
  /** Null while it is still the estimate, which follows the Exercises. */
  const [typed, setTyped] = useState<string[] | null>(null);
  const [isChanged, setIsChanged] = useState(false);
  const [hasTriedToSave, setHasTriedToSave] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  /** Where the user was going when asked about what isn't saved. */
  const [leavingBy, setLeavingBy] = useState<NavigationAction | null>(null);
  const [isLeaving, setIsLeaving] = useState(false);

  // What the screens on top of this one came back with
  const [lastChanged, setLastChanged] = useState(changed);
  if (changed && changed !== lastChanged) {
    const { id, item } = changed;
    const isNew = items.every((each) => each.id !== id);
    setLastChanged(changed);
    setItems(isNew && item ? [...items, item] : items.flatMap((each) => (each.id !== id ? [each] : (item ?? []))));
    setIsChanged(true);
  }

  usePreventRemove(isChanged && !isLeaving, ({ data }) => {
    setIsDeleting(false);
    setLeavingBy(data.action);
  });
  // Only once it is no longer prevented
  useEffect(() => {
    if (!isLeaving) return;
    if (leavingBy) navigation.dispatch(leavingBy);
    else navigation.goBack();
  }, [isLeaving]);

  const known = original ? original.duration : estimateDuration(items, planned, settings);
  const texts = typed ?? textsFor('time', known);
  const duration = amountFrom('time', texts, known);
  const missing: string[] = [];
  if (items.length === 0) missing.push('at least one exercise');
  if (duration === null) missing.push('how long it took');

  function saveSession() {
    if (duration === null || missing.length > 0) {
      setHasTriedToSave(true);
      return;
    }
    log(items, duration);
    setIsLeaving(true);
  }

  function deleteSession() {
    remove();
    setIsLeaving(true);
  }

  function footer() {
    if (leavingBy) {
      return (
        <>
          <Question>Leave without saving?</Question>
          <Button label="Leave" kind="main" onPress={() => setIsLeaving(true)} />
          <Button label="Keep editing" onPress={() => setLeavingBy(null)} />
        </>
      );
    }
    if (isDeleting) {
      return (
        <>
          <Question>Delete this session? You can't undo this.</Question>
          <Button label="Delete" kind="main" onPress={deleteSession} />
          <Button label="Keep it" onPress={() => setIsDeleting(false)} />
        </>
      );
    }
    return (
      <>
        {hasTriedToSave && <Missing items={missing} />}
        <Button label="Save" kind="main" onPress={saveSession} />
      </>
    );
  }

  return (
    <FormScreen
      title={original ? 'Edit' : 'Log'}
      subtitle={`What you did on ${dateInWords(day)}`}
      onCancel={navigation.goBack}
      footer={footer()}
    >
      {items.length > 0 && (
        <Words size={15} color={colors.quietText} style={styles.note}>
          Tap an exercise to change what you did
        </Words>
      )}
      {items.map((item) => (
        <ResultRow
          key={item.id}
          item={item}
          hint="Opens it to change or remove"
          onPress={() => navigation.navigate('HandLogItem', { day, slot, item })}
        />
      ))}
      <View style={styles.add}>
        <Button label="Add exercise" onPress={() => navigation.navigate('ChooseExercise', { day, slot, logAs: newId(items) })} />
      </View>
      <AmountFields
        measure="time"
        prefix="Duration"
        texts={texts}
        onChange={(entered) => {
          setTyped(entered);
          setIsChanged(true);
        }}
      />
      {!original && !typed && known !== null && (
        <Words size={15} color={colors.quietText} style={styles.note}>
          This is an estimate. Change it if you know better.
        </Words>
      )}
      {original && !isDeleting && (
        <View style={styles.delete}>
          <Button label="Delete session" onPress={() => setIsDeleting(true)} />
        </View>
      )}
    </FormScreen>
  );
}

function Question({ children }: { children: string }) {
  return (
    <Words accessibilityRole="alert" accessibilityLiveRegion="polite" size={17} weight="semiBold" style={styles.question}>
      {children}
    </Words>
  );
}

const styles = StyleSheet.create({
  note: { marginTop: 8, marginLeft: 4, lineHeight: 21 },
  add: { marginTop: 10, marginBottom: 8 },
  question: { textAlign: 'center' },
  delete: { marginTop: 32 },
});
