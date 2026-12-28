import { Screen } from '@/components/layout/screen';
import { ScreenHeader } from '@/components/layout/screen-header';
import { PlaceholderCard } from '@/components/ui/placeholder-card';

export default function CreateSentenceScreen() {
  return (
    <Screen>
      <ScreenHeader
        title="Create Sentence"
        subtitle="Compose a sentence, choose a tempo, and audition the intoned phrase."
      />

      <PlaceholderCard
        icon={{ ios: 'square.and.pencil', android: 'edit_note', web: 'edit_note' }}
        title="Sentence composer"
        body="Sentence input with backend syllable-limit guidance, 25–70 BPM selection, calibration gating, and Test Phrase / Save Phrase actions will live here."
      />
    </Screen>
  );
}
