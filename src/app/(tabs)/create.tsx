import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';

import { Screen } from '@/components/layout/screen';
import { ScreenHeader } from '@/components/layout/screen-header';
import { ConfirmModal } from '@/components/ui/confirm-modal';
import { ROUTES } from '@/constants/routes';
import { AuditionPanel } from '@/features/create/components/audition-panel';
import { BpmSelectorCard } from '@/features/create/components/bpm-selector-card';
import { CalibrationBanner } from '@/features/create/components/calibration-banner';
import { PhraseActionsCard } from '@/features/create/components/phrase-actions-card';
import { PhraseComposerCard } from '@/features/create/components/phrase-composer-card';
import { usePhraseAudition } from '@/features/create/hooks/use-phrase-audition';
import { usePhraseDraft } from '@/features/create/hooks/use-phrase-draft';
import { useCalibrationStatus } from '@/features/calibration/calibration-status';

export default function CreateSentenceScreen() {
  const router = useRouter();
  const calibrationStatus = useCalibrationStatus();
  const draft = usePhraseDraft();
  const audition = usePhraseAudition({
    draftRevision: draft.draftRevision,
    text: draft.analysis.normalizedText,
    bpm: draft.bpm,
  });
  const { stop: stopAudition } = audition;
  const [discardConfirmVisible, setDiscardConfirmVisible] = useState(false);

  const canDiscard = draft.hasDraftContent;

  useFocusEffect(
    useCallback(() => {
      return () => {
        stopAudition();
      };
    }, [stopAudition])
  );

  const handleTest = () => {
    if (!draft.canTest) return;
    audition.test();
  };

  const handleSave = () => {
    if (!draft.canSave) return;
    stopAudition();
    void draft.save();
  };

  const handleRequestDiscard = () => {
    if (!canDiscard || draft.isSaving) return;
    setDiscardConfirmVisible(true);
  };

  const handleConfirmDiscard = () => {
    draft.discard();
    audition.clear();
    setDiscardConfirmVisible(false);
  };

  const handleOpenTherapy = () => {
    router.push(ROUTES.therapy);
  };

  const discardTitle = draft.isSavedCurrent ? 'Clear this draft?' : 'Discard your draft?';
  const discardMessage = draft.isSavedCurrent
    ? 'Composer resets to 55 BPM. Saved phrases stay in your library.'
    : draft.hasSavedVersion
      ? 'Unsaved edits are lost. Saved phrases stay in your library.'
      : 'This clears your sentence and resets tempo to 55 BPM.';
  const discardConfirmLabel = draft.isSavedCurrent ? 'Clear' : 'Discard';

  return (
    <>
      <Screen>
        <ScreenHeader title="Create Sentence" />

        <CalibrationBanner
          isCalibrated={calibrationStatus.isCalibrated}
          isLoading={calibrationStatus.isLoading}
          hasError={Boolean(calibrationStatus.error)}
          onCalibrate={() => router.push(ROUTES.calibration)}
          onRetry={calibrationStatus.refresh}
        />

        <PhraseComposerCard
          value={draft.text}
          onChangeText={draft.updateText}
          analysis={draft.analysis}
          status={draft.status}
          isSaving={draft.isSaving}
        />

        <BpmSelectorCard bpm={draft.bpm} onSelect={draft.updateBpm} disabled={draft.isSaving} />

        <AuditionPanel
          sentence={draft.text}
          bpm={draft.bpm}
          phase={audition.phase}
          error={audition.error}
          canTest={draft.canTest}
          isCalibrated={draft.isCalibrated}
          isSaving={draft.isSaving}
          draftIssue={draft.analysis.issue}
          onTest={handleTest}
          onStop={stopAudition}
        />

        <PhraseActionsCard
          canSave={draft.canSave}
          canDiscard={canDiscard}
          isSaving={draft.isSaving}
          isSavedCurrent={draft.isSavedCurrent}
          hasSavedVersion={draft.hasSavedVersion}
          saveError={draft.saveError}
          onSave={handleSave}
          onDiscard={handleRequestDiscard}
          onOpenTherapy={handleOpenTherapy}
        />
      </Screen>

      <ConfirmModal
        visible={discardConfirmVisible}
        title={discardTitle}
        message={discardMessage}
        confirmLabel={discardConfirmLabel}
        cancelLabel="Keep editing"
        destructive
        onConfirm={handleConfirmDiscard}
        onCancel={() => setDiscardConfirmVisible(false)}
      />
    </>
  );
}
