import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { acceptedText, allowsDecimals, type Measure } from '../amounts/amounts';
import { useAmounts } from '../amounts/useAmounts';
import { Button } from './Button';
import { TabScreen } from './TabScreen';
import { fonts, ink, useColors } from './theme';
import { LARGEST_TEXT, Words } from './Words';

interface FormScreenProps {
  title: string;
  subtitle: string;
  onCancel(): void;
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
          action={<Button label="Cancel" kind="header" onPress={onCancel} />}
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
      maxFontSizeMultiplier={LARGEST_TEXT}
      style={[styles.field, { backgroundColor: colors.softGround, color: colors.text }, style]}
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
}

/** Text fields for an amount, each with its own label. */
export function AmountFields({ measure, texts, onChange, isOptional }: AmountFieldsProps) {
  const colors = useColors();
  const { fieldsFor } = useAmounts();
  return (
    <View style={styles.amounts}>
      {fieldsFor(measure).map((name, index) => (
        <View key={name} style={styles.amount}>
          <Label>{name}</Label>
          <Field
            accessibilityLabel={name}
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
    <Words accessibilityRole="alert" size={17} weight="semiBold" style={styles.missing}>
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
  field: { minHeight: 56, borderRadius: 28, paddingHorizontal: 22, fontSize: 19, fontFamily: fonts.medium },
  amounts: { flexDirection: 'row', gap: 12 },
  amount: { flex: 1 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  choice: { minHeight: 48, borderRadius: 24, paddingHorizontal: 20, justifyContent: 'center' },
  missing: { textAlign: 'center' },
});
