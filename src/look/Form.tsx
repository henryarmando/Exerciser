import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { acceptedText, allowsDecimals, type Measure } from '../amounts/amounts';
import { useAmounts } from '../amounts/useAmounts';
import { Button } from './Button';
import { TabScreen } from './TabScreen';
import { fonts, ink, useColors } from './theme';
import { Words } from './Words';

const FIELD_TEXT = 19;

interface FormScreenProps {
  title: string;
  subtitle: string;
  /** Left out where there is nothing to cancel. */
  onCancel?(): void;
  footer?: ReactNode;
  children: ReactNode;
}

/** A screen that opens over the tabs to fill something in. */
export function FormScreen({ title, subtitle, onCancel, footer, children }: FormScreenProps) {
  const colors = useColors();
  const { bottom } = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.fill, { backgroundColor: colors.ground }]}>
      <View style={[styles.fill, { paddingBottom: bottom + 14 }]}>
        <TabScreen
          title={title}
          subtitle={subtitle}
          action={onCancel && <Button label="Cancel" kind="header" onPress={onCancel} />}
          footer={footer}
        >
          {children}
        </TabScreen>
      </View>
    </KeyboardAvoidingView>
  );
}

export function Label({ children }: { children: string }) {
  return (
    <Words size={17} weight="bold" style={styles.label}>
      {children}
    </Words>
  );
}

export function Field({ style, ...props }: TextInputProps) {
  const colors = useColors();
  return (
    <TextInput
      maxFontSizeMultiplier={1.35} // More, and two fields side by side would have no room for what is typed
      style={[styles.field, { backgroundColor: colors.softGround, borderColor: colors.handle, color: colors.text }, style]}
      {...props}
    />
  );
}

interface AmountFieldsProps {
  measure: Measure;
  /** One for each of the measure's fields. See `textsFor` and `amountFrom`. */
  texts: string[];
  onChange(texts: string[]): void;
  isOptional?: boolean;
  /** Tells apart several of the same: "Set 1" makes "Set 1, number of reps". */
  prefix?: string;
}

/** Text fields for an amount, each with its own label. */
export function AmountFields({ measure, texts, onChange, isOptional, prefix }: AmountFieldsProps) {
  const colors = useColors();
  const { fieldsFor } = useAmounts();
  const labels = fieldsFor(measure).map((name) => (prefix ? `${prefix}, ${name.toLowerCase()}` : name));
  return (
    <View style={styles.amounts}>
      {labels.map((label, index) => (
        <View key={label} style={styles.amount}>
          <Label>{label}</Label>
          <Field
            accessibilityLabel={label}
            value={texts[index]}
            onChangeText={(text) =>
              onChange(texts.map((old, other) => (other === index ? acceptedText(measure, text) : old)))
            }
            keyboardType={allowsDecimals(measure) ? 'decimal-pad' : 'number-pad'}
            selectTextOnFocus
            placeholder={isOptional ? 'Optional' : undefined}
            placeholderTextColor={colors.quietText}
          />
        </View>
      ))}
    </View>
  );
}

interface OneOfProps<Value> {
  /** Left out where what is above it says enough. */
  label?: string;
  tint: string;
  options: { value: Value; name: string }[];
  chosen: Value;
  onChoose(value: NoInfer<Value>): void;
}

/** A choice of exactly one of a few. */
export function OneOf<Value extends string | number | boolean | null>({ label, tint, options, chosen, onChoose }: OneOfProps<Value>) {
  return (
    <>
      {label && <Label>{label}</Label>}
      <Choices>
        {options.map(({ value, name }) => (
          <Choice
            key={String(value)}
            role="radio"
            label={name}
            tint={tint}
            isChosen={value === chosen}
            onPress={() => onChoose(value)}
          />
        ))}
      </Choices>
    </>
  );
}

/** Lays out choices of which only one can be chosen. */
export function Choices({ children }: { children: ReactNode }) {
  return (
    <View style={styles.choices} accessibilityRole="radiogroup">
      {children}
    </View>
  );
}

interface ChoiceProps {
  role: 'radio' | 'checkbox';
  label: string;
  tint: string;
  isChosen: boolean;
  onPress(): void;
}

export function Choice({ role, label, tint, isChosen, onPress }: ChoiceProps) {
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

/** Says what a form still needs, if anything. */
export function Missing({ items }: { items: string[] }) {
  if (items.length === 0) return null;
  return (
    <Words accessibilityRole="alert" accessibilityLiveRegion="polite" size={17} weight="semiBold" style={styles.missing}>
      To save, add {inWords(items)}.
    </Words>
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
  field: { minHeight: 56, borderRadius: 28, borderWidth: 1.5, paddingHorizontal: 21, fontSize: FIELD_TEXT, fontFamily: fonts.medium },
  amounts: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  amount: { flex: 1 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  choice: { minHeight: 48, borderRadius: 24, paddingHorizontal: 20, justifyContent: 'center', maxWidth: '100%' },
  missing: { textAlign: 'center' },
});
