import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';

import { useAmounts } from '../amounts/useAmounts';
import type { Screens } from '../App';
import { Button } from '../look/Button';
import { AmountFields, FormScreen, Missing } from '../look/Form';
import { useSettings } from '../settings/useSettings';

/** Changes how long new Rests are. */
export function RestLengthScreen({ navigation }: NativeStackScreenProps<Screens, 'RestLength'>) {
  const { settings, change } = useSettings();
  const { amountFrom, textsFor } = useAmounts();
  const [texts, setTexts] = useState(() => textsFor('rest', settings.defaultRest));
  const [hasTriedToSave, setHasTriedToSave] = useState(false);
  const defaultRest = amountFrom('rest', texts);

  function saveLength() {
    if (defaultRest === null) {
      setHasTriedToSave(true);
      return;
    }
    change({ defaultRest });
    navigation.goBack();
  }

  return (
    <FormScreen
      title="Rest"
      subtitle="How long new rests are"
      onCancel={navigation.goBack}
      footer={
        <>
          {hasTriedToSave && <Missing items={defaultRest === null ? ['how long to rest'] : []} />}
          <Button label="Save" kind="main" onPress={saveLength} />
        </>
      }
    >
      <AmountFields measure="rest" texts={texts} onChange={setTexts} />
    </FormScreen>
  );
}
