<template>
  <Teleport to="body">
    <Transition name="modal">
      <div v-if="modelValue" class="workspace-dialog__overlay">
        <Transition name="dialog" appear>
          <div v-if="modelValue" class="workspace-dialog" role="dialog" aria-modal="true">
            <ProjectWorkspaceHeader
              :title="project?.name || 'New project'"
              :badge="vodPresetConfig ? `${vodPresetConfig.targetAspectRatio} Pre-Edit` : undefined"
              @close="close"
            >
              <Button
                variant="secondary"
                size="sm"
                :loading="isCreatingProject"
                title="Open the full downloaded video in the video editor"
                @click="onEditFullProject"
              >
                <Clapperboard v-if="!isCreatingProject" />
                {{ isCreatingProject ? 'Opening editor...' : 'Open in editor' }}
              </Button>
            </ProjectWorkspaceHeader>

            <!-- Main Content Area -->
            <div class="workspace-dialog__content">
              <!-- Left Column: Video Player & Controls -->
              <div
                ref="videoPlayerSectionRef"
                class="workspace-dialog__player-column"
                :class="{ 'workspace-dialog__player-column--fullscreen': isFullscreen }"
              >
                <div v-if="quickEditBarClipId" class="border-b border-line-subtle px-3 py-2 text-xs text-fg-muted">
                  <div class="flex flex-wrap items-center gap-2">
                    <span class="font-medium text-fg">Quick Edits</span>
                    <div class="inline-flex rounded-md border border-line-subtle bg-surface p-0.5">
                      <button type="button" class="rounded px-2.5 py-1" :class="selectedCreatorSkillEdit?.selectedVersion !== 'edited' ? 'bg-brand-soft text-brand' : 'text-fg-muted'" @click="onSelectCreatorSkillVersion('raw')">Raw clip</button>
                      <button type="button" class="rounded px-2.5 py-1 disabled:opacity-40" :class="selectedCreatorSkillEdit?.selectedVersion === 'edited' ? 'bg-brand-soft text-brand' : 'text-fg-muted'" :disabled="!selectedCreatorSkillEdit?.edited?.path" :title="selectedCreatorSkillEdit ? undefined : 'This clip was detected without an AI edit'" @click="onSelectCreatorSkillVersion('edited')">AI edit</button>
                      <button type="button" class="rounded px-2.5 py-1 text-fg-muted hover:text-fg disabled:opacity-40" :disabled="isCreatingProject" @click="onQuickEditClip(quickEditBarClipId)">Templates</button>
                    </div>
                    <span v-if="selectedCreatorSkillEdit && !selectedCreatorSkillEdit.edited?.path" class="text-fg-subtle">{{ selectedCreatorSkillEdit.status === 'failed' ? 'AI edit unavailable' : selectedCreatorSkillEdit.status === 'needs_review' ? 'AI edit ready for review' : `AI edit ${selectedCreatorSkillEdit.status.replace('_', ' ')}` }}</span>
                    <button type="button" class="ml-auto rounded-md border border-line-subtle px-2.5 py-1 text-fg hover:bg-surface-hover" :disabled="isCreatingProject" @click="onEditClip(quickEditBarClipId)">Edit clip</button>
                  </div>
                  <template v-if="selectedCreatorSkillEdit">
                  <div v-if="selectedCreatorSkillEdit.status === 'failed'" role="alert" class="mt-2 flex flex-wrap items-center justify-between gap-2 rounded bg-red-500/10 px-2 py-1.5 text-red-400">
                    <span>{{ selectedCreatorSkillEdit.reviewItems[0] || 'The AI edit failed. Your raw clip is still available.' }}</span>
                    <button type="button" class="rounded border border-red-400/40 px-2 py-1 font-medium hover:bg-red-500/10" @click="onRetryCreatorSkillEdit">Retry AI edit</button>
                  </div>
                  <div v-else-if="selectedCreatorSkillEdit.status === 'awaiting_approval'" class="mt-2 flex items-center justify-between gap-2 rounded bg-brand-soft px-2 py-1.5 text-brand">
                    <span>AI editing has not started. Your raw clip is ready.</span>
                    <button type="button" class="rounded border border-brand-line px-2 py-1 font-medium" @click="onApproveCreatorSkillEdits">Start AI editing</button>
                  </div>
                  <p v-else-if="['queued', 'editing', 'rendering'].includes(selectedCreatorSkillEdit.status)" role="status" class="mt-2 rounded bg-brand-soft px-2 py-1.5 text-brand">
                    AI editing is {{ selectedCreatorSkillEdit.status }}. You can keep using the raw clip while it runs. The AI edit will become selectable when it is ready.
                  </p>
                  <details v-if="selectedCreatorSkillEdit.playbookPackage || selectedCreatorSkillEdit.edited || selectedCreatorSkillEdit.reviewItems.length && selectedCreatorSkillEdit.status !== 'failed'" class="mt-2">
                    <summary class="cursor-pointer text-fg-muted">Review &amp; export AI materials</summary>
                    <div class="mt-2 flex flex-wrap gap-2">
                    <button v-if="selectedCreatorSkillEdit.edited?.captionsPath" type="button" class="rounded px-2 py-1 text-brand" @click="onSaveCreatorSkillCaptions">Save draft captions</button>
                    <button v-if="selectedCreatorSkillEdit.edited?.contactSheetPath" type="button" class="rounded px-2 py-1 text-brand" @click="onSaveCreatorSkillContactSheet">Save visual contact sheet</button>
                    <button v-if="selectedCreatorSkillEdit.edited?.phonePreviewPath" type="button" class="rounded px-2 py-1 text-brand" @click="onSaveCreatorSkillPhonePreview">Save phone preview</button>
                    <button v-if="selectedCreatorSkillEdit.edited?.tiktokSafePath" type="button" class="rounded px-2 py-1 text-brand" @click="onSaveCreatorSkillTikTokCut">Save TikTok cut before sponsor read</button>
                    <button v-if="selectedCreatorSkillEdit.edited?.tiktokCaptionsPath" type="button" class="rounded px-2 py-1 text-brand" @click="onSaveCreatorSkillTikTokCaptions">Save TikTok cut captions</button>
                    <button v-if="selectedCreatorSkillEdit.playbookPackage" type="button" class="rounded px-2 py-1 text-brand" @click="onSaveCreatorSkillDocuments">Save playbook files</button>
                    <button v-if="selectedCreatorSkillEdit.playbookPackage && selectedCreatorSkillEdit.edited?.path" type="button" class="rounded px-2 py-1 text-brand" @click="onSaveCreatorSkillDelivery">Save full delivery folder</button>
                    </div>
                  <details v-if="selectedCreatorSkillEdit.reviewItems.length && selectedCreatorSkillEdit.status !== 'failed'" class="mt-1">
                    <summary class="cursor-pointer">{{ selectedCreatorSkillEdit.reviewItems.length }} review item{{ selectedCreatorSkillEdit.reviewItems.length === 1 ? '' : 's' }}</summary>
                    <ul class="mt-1 list-disc space-y-1 pl-4"><li v-for="(item, index) in selectedCreatorSkillEdit.reviewItems" :key="index">{{ item }}</li></ul>
                  </details>
                  <details v-if="selectedCreatorSkillEdit.edited?.editorNotes" class="mt-1">
                    <summary class="cursor-pointer">AI editor notes</summary>
                    <p class="mt-1 max-h-40 overflow-y-auto whitespace-pre-wrap">{{ selectedCreatorSkillEdit.edited.editorNotes }}</p>
                  </details>
                  <CreatorSkillPackageReview v-if="selectedCreatorSkillEdit.playbookPackage" :item="selectedCreatorSkillEdit.playbookPackage" :source-captures="selectedCreatorSkillEdit.sourceCaptures" :claim-evidence="selectedCreatorSkillEdit.claimEvidence" :master-md5="selectedCreatorSkillEdit.edited?.masterMd5" @review="onReviewCreatorSkillClaim" @review-footage="onReviewCreatorSkillFootage" @review-finding="onReviewCreatorSkillFinding" @review-signoff="onReviewCreatorSkillSignoff" />
                  <details v-if="selectedCreatorSkillEdit.sourceCaptures?.length" class="mt-1">
                    <summary class="cursor-pointer">Captured public pages for review</summary>
                    <p class="mt-1">Read each page before relying on a claim or brand asset. Static screenshots omit external images, fonts, and styles; inspect the live page for exact appearance. A saved page does not verify a claim.</p>
                    <div v-for="capture in selectedCreatorSkillEdit.sourceCaptures" :key="capture.index" class="mt-1">
                      {{ capture.title }} · {{ capture.kind }} · {{ capture.fetchedAt }} · Page date: {{ capture.pagePublishedAt || 'not found' }}
                      <button type="button" class="ml-1 text-brand" @click="onSaveCreatorSkillSourceCapture(capture)">Save text</button>
                      <button v-if="capture.screenshotPath" type="button" class="ml-2 text-brand" @click="saveCreatorSkillBinaryFile(capture.screenshotPath!, `${selectedCreatorSkillEdit?.clipId ?? 'clip'}-source-${capture.index}.png`, 'Save static page screenshot', 'PNG image', 'png')">Save screenshot</button>
                      <img v-if="capture.screenshotPath" :src="convertFileSrc(capture.screenshotPath)" :alt="`Static capture of ${capture.title}`" class="mt-1 w-full rounded border border-line-subtle" />
                    </div>
                  </details>
                  <details v-if="selectedCreatorSkillEdit.edited?.contactSheetPath" class="mt-1">
                    <summary class="cursor-pointer">Visual contact sheet</summary>
                    <p class="mt-1">Scan the rendered clip for unsafe screens, bad crops, and graphic glitches.</p>
                    <img :src="convertFileSrc(selectedCreatorSkillEdit.edited.contactSheetPath)" alt="Rendered clip contact sheet" class="mt-2 w-full rounded border border-line-subtle" />
                  </details>
                  <details v-if="selectedCreatorSkillEdit.thumbnailCandidates?.length" class="mt-1">
                    <summary class="cursor-pointer">Thumbnail frame options</summary>
                    <p class="mt-1">Frames from the source clip. Choose or design a final thumbnail after review.</p>
                    <div class="mt-2 grid grid-cols-4 gap-2">
                      <img
                        v-for="candidate in selectedCreatorSkillEdit.thumbnailCandidates"
                        :key="candidate.path"
                        :src="convertFileSrc(candidate.path)"
                        :alt="`Source frame at ${candidate.sourceTime.toFixed(1)} seconds`"
                        class="w-full rounded border border-line-subtle object-cover"
                      />
                    </div>
                  </details>
                  <details v-if="selectedCreatorSkillEdit.thumbnailVariants?.length" class="mt-1">
                    <summary class="cursor-pointer">Thumbnail A–D review drafts</summary>
                    <p class="mt-1">Built locally from this VOD. Check the frame, wording, and asset rights before publishing.</p>
                    <div class="mt-2 grid grid-cols-2 gap-2">
                      <div v-for="variant in selectedCreatorSkillEdit.thumbnailVariants" :key="variant.index">
                        <img :src="convertFileSrc(variant.path)" :alt="`Thumbnail draft ${String.fromCharCode(65 + variant.index)}: ${variant.headline}`" class="w-full rounded border border-line-subtle" />
                        <div class="mt-2 flex flex-wrap items-start gap-2">
                          <div><span class="block text-[10px]">320 × 180</span><img :src="convertFileSrc(variant.path)" :alt="`Draft ${String.fromCharCode(65 + variant.index)} at 320 pixels`" width="320" height="180" class="max-w-full rounded border border-line-subtle" /></div>
                          <div><span class="block text-[10px]">168 × 94</span><img :src="convertFileSrc(variant.path)" :alt="`Draft ${String.fromCharCode(65 + variant.index)} at 168 pixels`" width="168" height="94" class="rounded border border-line-subtle" /></div>
                        </div>
                        <button type="button" class="text-brand" @click="onSaveCreatorSkillThumbnail(variant)">Save draft {{ String.fromCharCode(65 + variant.index) }}</button>
                      </div>
                    </div>
                  </details>
                  </details>
                  </template>
                </div>
                <WorkspacePreviewControls
                  v-if="vodPresetConfig"
                  v-model:ratio="previewAspectRatio"
                  v-model:social="activeSocialOverlay"
                  :options="aspectRatioOptions"
                />

                <!-- Video Player Container -->
                <div class="workspace-dialog__video-wrapper relative">
                  <VideoPlayer
                    :resolve-media-src="convertFileSrc"
                    :video-src="videoSrc"
                    :video-loading="videoLoading"
                    :video-error="videoError"
                    :is-playing="isPlaying"
                    :aspect-ratio="videoPlayerAspectRatio"
                    :focal-point="effectiveFocalPoint"
                    :framing-regions="currentFramingRegions"
                    :manual-framing-config="vodManualFramingConfigForPlayer"
                    :watermark-settings="workspacePlaybackIsBuiltExport ? undefined : watermarkSettings"
                    :watermark-data="workspacePlaybackIsBuiltExport ? null : currentWatermarkData"
                    :subtitle-settings="videoPlayerSubtitleSettings"
                    :subtitle-initial-position="videoPlayerSubtitleInitialPosition"
                    :transcript-words="videoPlayerTranscriptWordsForPlayer"
                    :transcript-segments="videoPlayerTranscriptSegmentsForPlayer"
                    :current-time="currentTime"
                    :clip-text-box-state="workspacePlaybackIsBuiltExport ? null : clipTextBoxForVideoPlayer"
                    :clip-text-box-interactive="clipTextBoxPlayerInteractive"
                    :clip-text-box-ignore-timing="rightPanelTab === 'text'"
                    :clip-absolute-start="clipTextBoxAbsoluteStart"
                    @togglePlayPause="togglePlayPause"
                    @timeUpdate="onTimeUpdate"
                    @loadedMetadata="onWorkspaceLoadedMetadata"
                    @videoEnded="onVideoEnded"
                    @videoError="onVideoError"
                    @loadStart="onLoadStart"
                    @canPlay="onCanPlay"
                    @retryLoad="loadVideoForProject"
                    @videoElementReady="onVideoElementReady"
                    @watermarkIdChange="onWatermarkIdChange"
                    @subtitlePositionChange="onSubtitlePositionChange"
                    @subtitleFontSizeChange="onSubtitleFontSizeChange"
                    @subtitleSelected="onSubtitleSelected"
                    @clipTextBoxPositionChange="onClipTextBoxPositionChange"
                    @clipTextBoxSelected="onClipTextBoxSelected"
                  />

                  <!-- Social Platform Overlay -->
                  <div
                    v-if="activeSocialOverlay"
                    style="position: absolute; inset: 0; z-index: 100; pointer-events: none; user-select: none"
                  >
                    <SocialOverlay
                      :preset="activeSocialOverlay"
                      :canvas-width="videoPlayerAspectRatio.width"
                      :canvas-height="videoPlayerAspectRatio.height"
                    />
                  </div>
                </div>

                <!-- Video Controls Bar -->
                <VideoControls
                  :video-src="videoSrc"
                  :video-loading="videoLoading"
                  :is-playing="isPlaying"
                  :current-time="currentTime"
                  :duration="duration"
                  :volume="volume"
                  :is-muted="isMuted"
                  :is-fullscreen="isFullscreen"
                  @togglePlayPause="togglePlayPause"
                  @toggleMute="toggleMute"
                  @updateVolume="updateVolume"
                  @goToBeginning="goToBeginning"
                  @toggleFullscreen="toggleFullscreen"
                  @seekTo="seekToTime"
                />
              </div>

              <!-- Right Column: Tabs (Clips / Transcript) -->
              <div class="workspace-dialog__media-column">
                <!-- Panel tabs -->
                <div class="flex h-11 shrink-0 items-center border-b border-line-subtle px-3">
                  <SegmentedControl v-model="rightPanelTab" :options="rightPanelTabOptions" size="sm" />
                </div>

                <!-- Clips Tab (v-show keeps state; animate-enter replays each time it is shown again) -->
                <MediaPanel
                  v-show="rightPanelTab === 'clips'"
                  ref="mediaPanelRef"
                  class="animate-enter"
                  :is-generating="clipGenerationInProgress"
                  :generation-progress="clipProgress"
                  :generation-stage="clipStage"
                  :generation-message="clipMessage"
                  :generation-error="clipError"
                  :project-id="project?.id"
                  :hovered-timeline-clip-id="hoveredTimelineClipId"
                  :is-playing-segments="isPlayingSegments"
                  :playing-clip-id="currentlyPlayingClipId"
                  :video-duration="duration"
                  :current-time="currentTime"
                  :aspect-ratio="selectedAspectRatio"
                  :creator-default-intro="creatorDefaultIntro"
                  :creator-default-outro="creatorDefaultOutro"
                  :creator-profile="creatorProfile"
                  :creator-profile-server-id="creatorProfileServerId"
                  :is-transcribing="isTranscribing"
                  :transcribe-progress="transcribeProgressValue"
                  :transcribe-stage="transcribeStage"
                  :transcribe-message="transcribeMessage"
                  :vod-preset-config="vodPresetConfig"
                  :clip-detection-disabled="clipDetectionDisabled"
                  :subtitle-settings="buildSubtitleSettingsForActivePreview"
                  :subtitle-settings-clip-id="activeSubtitleSettingsClipId"
                  @detectClips="onDetectClips"
                  @cancelDetection="onCancelDetection"
                  @clipHover="onClipHover"
                  @scrollToTimeline="onScrollToTimeline"
                  @deleteClip="onDeleteClip"
                  @playClip="onPlayClip"
                  @seekVideo="onSeekVideo"
                  @watermarkSettingsChanged="onWatermarkSettingsChanged"
                  @editClip="onEditClip"
                  @quickEditClip="onQuickEditClip"
                  @addClip="onAddClip"
                  @publishNow="onPublishNow"
                  @buildDialogOpen="onBuildDialogOpen"
                  @transcribeProject="onTranscribeProject"
                  @cancelTranscription="onCancelTranscription"
                  @viewTranscript="rightPanelTab = 'transcript'"
                />

                <!-- Subtitle Properties Tab -->
                <SubtitlePropertiesPanel
                  v-if="rightPanelTab === 'subtitles' && activeSubtitleSettings"
                  class="animate-enter"
                  :settings="activeSubtitleSettings"
                  :segments="subtitlePanelSegmentsForPanel"
                  :current-time="currentTime"
                  @close="rightPanelTab = 'clips'"
                  @updateSettings="onSubtitleSettingsUpdate"
                  @draft-segment-text="onSubtitleSegmentDraft"
                  @commit-segment-text="onSubtitleSegmentCommit"
                />

                <ClipTextBoxPropertiesPanel
                  v-if="rightPanelTab === 'text'"
                  class="animate-enter"
                  :state="activeClipTextBox"
                  :clip-duration="selectedClipDurationForTextBox"
                  @close="onCloseClipTextPanel"
                  @updateState="onClipTextBoxPanelPatch"
                  @delete="onClipTextBoxDelete"
                />

                <!-- Transcript Tab -->
                <div v-show="rightPanelTab === 'transcript'" class="flex h-full min-h-0 flex-1 animate-enter flex-col">
                  <TranscriptPanel
                    :project-id="project?.id"
                    :current-time="currentTime"
                    :duration="duration"
                    :hide-header="false"
                    @seekVideo="seekToTime"
                    @createClipFromTranscript="onCreateClipFromTranscript"
                    @deleteTimeRange="onDeleteTimeRange"
                    @splitAtTime="onSplitAtTime"
                  />
                </div>
              </div>
            </div>

            <!-- Timeline Section -->
            <div class="workspace-dialog__timeline">
              <Timeline
                ref="timelineRef"
                :video-src="videoSrc"
                :current-time="currentTime"
                :duration="duration"
                :timeline-hover-time="timelineHoverTime"
                :timeline-hover-position="timelineHoverPosition"
                :clips="timelineClips"
                :hovered-clip-id="hoveredClipId"
                :hovered-timeline-clip-id="hoveredTimelineClipId"
                :currently-playing-clip-id="currentlyPlayingClipId"
                :project-id="project?.id"
                @seekTimeline="seekTimeline"
                @timelineTrackHover="onTimelineTrackHover"
                @timelineMouseLeave="onTimelineMouseLeave"
                @timelineClipHover="onTimelineClipHover"
                @timelineSegmentClick="onTimelineSegmentClick"
                @scrollToMediaPanel="onScrollToMediaPanel"
                @zoomChanged="handleTimelineZoomChanged"
                @segmentUpdated="onSegmentUpdated"
                @refreshClipsData="onRefreshClipsData"
                @playFromTime="onPlayFromTime"
                @editClip="onEditClip"
                @quickEditClip="onQuickEditClip"
                @toggleSubtitles="onToggleSubtitles"
                @toggleText="onToggleText"
              />
            </div>
          </div>
        </Transition>
      </div>
    </Transition>
  </Teleport>

  <!-- Progress Modal (for error states or detailed view) -->
  <ClipGenerationProgress
    :visible="showProgress"
    :progress="clipProgress"
    :stage="clipStage"
    :message="clipMessage"
    :error="clipError"
    :is-connected="progressConnected"
    :can-close="!clipGenerationInProgress"
    @close="closeProgress"
  />

  <!-- Delete Confirmation Modal -->
  <ConfirmationModal
    :show="showDeleteDialog"
    title="Delete clip"
    message="Are you sure you want to delete this clip?"
    suffix=""
    confirm-text="Delete"
    variant="destructive"
    @close="handleDeleteDialogClose"
    @confirm="deleteClipConfirmed"
  />


  <!-- Clip Detection Confirmation Dialog -->
  <ClipDetectionConfirmDialog
    :model-value="showDetectConfirmDialog"
    :video-duration="duration"
    :is-transcribed="isTranscribed"
    :initial-subtitle-detection-defaults="detectionSubtitleDefaults"
    @update:model-value="showDetectConfirmDialog = $event"
    @confirm="onDetectClipsConfirmed"
  />

  <!-- Transcription Confirmation Dialog -->
  <TranscriptionConfirmDialog
    :model-value="showTranscribeConfirmDialog"
    :video-duration="duration"
    :segment-count="pendingSubtitleTranscriptionClipCount"
    :total-duration="pendingSubtitleTranscriptionTotalDuration"
    item-label="clip"
    :is-transcribed="transcriptionConfirmAlreadyTranscribed"
    @update:model-value="showTranscribeConfirmDialog = $event"
    @confirm="onTranscribeConfirmed"
  />

  <!-- Subtitle Editor Dialog -->
  <SubtitleEditorDialog
    :model-value="showSubtitleEditorDialog"
    :clips="subtitleEditorClips"
    :project-id="project?.id"
    :default-subtitle-settings="subtitleEditorDefaultSettings"
    @update:model-value="onSubtitleEditorOpenChange"
    @save="onSaveSubtitles"
  />

  <!-- Existing Project Dialog -->
  <ExistingProjectDialog
    :show="showExistingProjectDialog"
    :existing-project="existingProjectForClip"
    @open-existing="onOpenExistingProject"
    @create-new="onCreateNewProject"
    @cancel="onExistingProjectCancel"
  />

  <QuickEditDialog :clip="quickEditClip" @choose="chooseQuickEdit" />

  <!-- Quick Publish Wizard -->
  <QuickPublishWizard
    :show="showPublishWizard"
    :clip="clipToPublish"
    :clip-path="clipToPublishPath"
    :project-id="project?.id || ''"
    :thumbnail-url="clipToPublishThumbnail"
    @close="onPublishWizardClose"
  />
  <SimplifiedPublishDialog
    v-model="showSkillPublishDialog"
    :file-path="skillPublishPath"
    :title="skillPublishTitle"
    :aspect-ratio="skillPublishAspectRatio"
    :thumbnail-url="skillPublishThumbnail"
    :excluded-platforms="skillPublishExcludedPlatforms"
    @close="onSkillPublishClose"
  />
</template>

<script setup lang="ts">
  import { ref, watch, computed, nextTick, onMounted, onUnmounted } from 'vue';
  import {
    type Project,
    type ClipWithVersion,
    type CreatorProfileWithLinks,
    type IntroOutro,
    getClipsWithVersionsByProjectId,
    deleteClip,
    getWatermarkByServerId,
    getCreatorProfileByProjectId,
    getCreatorProfile,
    getProjectBrandingProfileId,
    getProject,
    createClipVersion,
    updateClip,
    getOrCreateManualSession,
  } from '@/services/database';
  import { resolveIntroOutroById } from '@/services/database/intro-outros';
  import {
    resolveApplicableProfiles,
    resolveAutoBrandingProfile,
    isOrgSuppliedAccount,
  } from '@/composables/useBrandingProfileSelection';
  import { getWatermarkImage } from '@/services/database/watermarks';
  import {
    getVideoEditorProjectsForClip,
    getVideoEditorProjectsForRawVideo,
    type VideoEditorProject,
  } from '@/services/database';
  import { Smartphone, Clapperboard, ChevronDown, CheckCircle2 } from 'lucide-vue-next';
  import { Button } from '@/components/ui/button';
  import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuTrigger,
  } from '@/components/ui/dropdown-menu';
  import { SegmentedControl } from '@/components/ui/segmented-control';
  import { type SegmentedOption } from '@/components/ui/segmented-control/types';
  import { invoke, convertFileSrc } from '@tauri-apps/api/core';
  import type {
    ActiveVodPresetConfig,
    ManualFramingConfig,
    SubtitleOverride,
    SubtitleSettings,
    WatermarkSettings,
    WordInfo,
    WhisperSegment,
  } from '@/types';
  import ProjectWorkspaceHeader from './ProjectWorkspaceHeader.vue';
  import VideoPlayer from './VideoPlayer.vue';
  import VideoControls from './VideoControls.vue';
  import MediaPanel from './MediaPanel.vue';
  import Timeline from './Timeline.vue';
  import ClipGenerationProgress from './ClipGenerationProgress.vue';
  import ConfirmationModal from './ConfirmationModal.vue';
  import ClipDetectionConfirmDialog from './ClipDetectionConfirmDialog.vue';
  import TranscriptionConfirmDialog from './TranscriptionConfirmDialog.vue';
  import SubtitleEditorDialog from './SubtitleEditorDialog.vue';
  import TranscriptPanel from './TranscriptPanel.vue';
  import SubtitlePropertiesPanel from './SubtitlePropertiesPanel.vue';
  import ClipTextBoxPropertiesPanel from './ClipTextBoxPropertiesPanel.vue';
  import WorkspacePreviewControls from './WorkspacePreviewControls.vue';
  import SocialOverlay from '@/editor/components/preview/SocialOverlay.vue';
  import type { SocialOverlayPreset } from '@/editor/types/social-overlays';
  import { useTranscriptionOnly } from '@/composables/useTranscriptionOnly';
  import { useRouter } from 'vue-router';
  import ExistingProjectDialog from './clip-editor/ExistingProjectDialog.vue';
  import QuickEditDialog from './clip-editor/QuickEditDialog.vue';
  import { useQuickEdit } from '@/composables/useQuickEdit';
  import { queueTemplate } from '@/editor/templates/queued-template';
  import QuickPublishWizard from './QuickPublishWizard.vue';
  import SimplifiedPublishDialog from './SimplifiedPublishDialog.vue';
  import {
    createVideoEditorProjectFromClip,
    createVideoEditorProjectFromProject,
  } from '@/services/video-editor-project-creator';
  import { pickPrimaryRawVideo, resolveRawVideosForProject } from '@/services/project-raw-video-resolve';
  import { useInEditorClips } from '@/stores/useInEditorClips';
  import { useVideoPlayer } from '@/composables/useVideoPlayer';
  import { useProgressSocket } from '@/composables/useProgressSocket';
  import { useToast } from '@/composables/useToast';
  import { useWindowClose } from '@/composables/useWindowClose';
  import { useVideoFocalPoint } from '@/composables/useVideoFocalPoint';
  import { useTranscriptData } from '@/composables/useTranscriptData';
  import {
    flattenWhisperSegmentsForClipSubtitlePanel,
    type SubtitlePanelTranscriptRow,
  } from '@/utils/transcriptPanelSegments';
  import { updateTranscriptWhisperCellRange } from '@/services/database/transcript-words';
  import { getUserOrganizationAssets } from '@/services/organizationAssetsApi';
  import { ensureAssetDownloaded } from '@/services/orgAssetSync';
  import { useClipDetectionTracking } from '@/composables/useClipDetectionTracking';
  import { getCreatorSkillEdit, selectCreatorSkillVersion } from '@/services/database/creator-skill-edits';
  import CreatorSkillPackageReview from '@/components/CreatorSkillPackageReview.vue';
  import { CREATOR_SKILL_DOCUMENT_NAMES, type CreatorSkillClipEdit } from '@clippster/shared-types';
  import { useAuthStore } from '@/stores/auth';
  import {
    getClipIdsWithTranscripts,
    getRawVideo,
    getRawVideoByPath,
    getRawVideosByProjectId,
    getTranscriptByRawVideoId,
    getTranscriptSegments,
    getTranscriptsWithRawVideosByProjectId,
  } from '@/services/database';
  import { getProjectVodPresetConfig } from '@/services/database/vod-presets';
  import {
    updateClipFullSubtitleSettings,
    updateClipSubtitlePosition,
    updateClipTextOverlay,
  } from '@/services/database/clips';
  import { parseClipTextOverlayJson, createDefaultClipTextBoxState, type ClipTextBoxState } from '@/utils/clipTextBox';
  import { parseCreatorClipBuildDefaults } from '@/composables/useCreatorClipDefaults';
  import { captionPresetSettings } from '@/utils/captionPresetSettings';
  import { parseTranscriptToWords } from '@/utils/timelineUtils';
  import { usesProjectSource, workspaceClipSegments, sameMediaPath } from '@/utils/workspaceClipTiming';
  import {
    ensureShortVideoAutoClip,
    isShortVideoAutoClipEligible,
    SHORT_VIDEO_CLIP_THRESHOLD_SECONDS,
  } from '@/services/database/auto-clips';

  const authStore = useAuthStore();
  const { error: showError, success: showSuccess } = useToast();
  const { hasAnyActiveDetection, startDetection, updateProgress, completeDetection, getDetectionState } =
    useClipDetectionTracking();
  const { setClipGenerationInProgress } = useWindowClose();
  const inEditorStore = useInEditorClips();
  inEditorStore.hydrate();

  const props = defineProps<{
    modelValue: boolean;
    project?: Project | null;
    /** Optional clip ID to preselect and scroll to when dialog opens */
    initialClipId?: string | null;
  }>();

  const emit = defineEmits<{
    'update:modelValue': [value: boolean];
  }>();

  const router = useRouter();

  // Progress state
  const showProgress = ref(false);
  const clipGenerationInProgress = ref(false);

  // Delete state
  const showDeleteDialog = ref(false);
  const clipToDelete = ref<string | null>(null);

  // Clip detection confirmation state
  const showDetectConfirmDialog = ref(false);

  // Transcription confirmation state
  const showTranscribeConfirmDialog = ref(false);

  // Subtitle editor state
  const showSubtitleEditorDialog = ref(false);
  /** When set, Edit Subtitles targets these clips only (e.g. POI generate-subtitles flow). */
  const subtitleEditorClipIds = ref<string[]>([]);

  // Right panel tab state
  const rightPanelTab = ref<'clips' | 'transcript' | 'subtitles' | 'text'>('clips');

  const activeClipTextBox = ref<ClipTextBoxState | null>(null);
  let clipTextPersistTimer: ReturnType<typeof setTimeout> | null = null;

  // Transcription progress state
  const isTranscribing = ref(false);
  const transcribeProgressValue = ref(0);
  const transcribeStage = ref('');
  const transcribeMessage = ref('');
  const cancelTranscriptionFn = ref<(() => void) | null>(null);
  const pendingSubtitleTranscriptionClipIds = ref<string[]>([]);

  const isCreatingProject = ref(false);

  // Existing project dialog state (shown when clip has been edited before)
  const { quickEditClip, chooseQuickEdit, startQuickEdit } = useQuickEdit();
  const showExistingProjectDialog = ref(false);
  const existingProjectForClip = ref<VideoEditorProject | null>(null);
  const isFullProjectEditorOpen = ref(false);
  const pendingFullProjectEdit = ref<{
    projectId: string;
    projectName: string;
    rawVideoId: string;
  } | null>(null);
  const pendingClipToEdit = ref<{
    clipId: string;
    startTime: number;
    endTime: number;
    title: string;
    segments: { start_time: number; end_time: number }[];
    template?: string;
    forceRawSource?: boolean;
    sourcePath?: string;
  } | null>(null);

  // Quick Publish Wizard state
  const showPublishWizard = ref(false);
  const clipToPublish = ref<ClipWithVersion | null>(null);
  const clipToPublishPath = ref<string>('');
  const showSkillPublishDialog = ref(false);
  const skillPublishPath = ref('');
  const skillPublishTitle = ref('');
  const skillPublishAspectRatio = ref('16:9');
  const skillPublishThumbnail = ref<string | null>(null);
  const skillPublishExcludedPlatforms = ref<string[]>([]);
  const clipToPublishThumbnail = ref<string | null>(null);

  // Segmented playback tracking
  const currentlyPlayingClipId = ref<string | null>(null);
  const lastPlayedClipId = ref<string | null>(null);

  // Selected clip for subtitle editing (separate from playback)
  const selectedClipId = ref<string | null>(null);
  const selectedCreatorSkillEdit = ref<CreatorSkillClipEdit | null>(null);
  /** The clip the Quick Edits bar acts on. */
  const quickEditBarClipId = computed(() => {
    const clipId = selectedClipId.value;
    return clipId && timelineClips.value.some((clip) => clip.id === clipId) ? clipId : null;
  });

  watch([() => props.modelValue, selectedClipId], ([open, clipId], _previous, onCleanup) => {
    if (!open || !clipId) return;
    if (selectedCreatorSkillEdit.value?.clipId !== clipId) {
      // Never leave another clip's AI edit on screen while this one's loads
      selectedCreatorSkillEdit.value = null;
      getCreatorSkillEdit(clipId)
        .then((edit) => {
          if (selectedClipId.value === clipId) selectedCreatorSkillEdit.value = edit;
        })
        .catch((error) => console.warn('[ProjectWorkspaceDialog] Could not load the AI edit:', error));
    }
    const timer = window.setInterval(async () => {
      const current = selectedCreatorSkillEdit.value;
      if (current?.clipId !== clipId || ['queued', 'researching', 'editing', 'rendering'].includes(current.status)) {
        try {
          const updated = await getCreatorSkillEdit(clipId);
          if (selectedClipId.value === clipId && props.modelValue) {
            selectedCreatorSkillEdit.value = updated;
            if (updated?.edited?.path && !current?.edited?.path && updated.selectedVersion === 'edited') {
              const clip = timelineClips.value.find((item) => item.id === clipId);
              if (clip) await onPlayClip(clip);
            }
          }
        } catch (error) {
          console.warn('[ProjectWorkspaceDialog] Could not refresh Clippster Skill status:', error);
        }
      }
    }, 3000);
    onCleanup(() => window.clearInterval(timer));
  });

  async function onSelectCreatorSkillVersion(version: CreatorSkillClipEdit['selectedVersion']) {
    const clipId = selectedClipId.value;
    if (!clipId || !selectedCreatorSkillEdit.value) return;
    await selectCreatorSkillVersion(clipId, version);
    selectedCreatorSkillEdit.value = await getCreatorSkillEdit(clipId);
    const clip = timelineClips.value.find((item) => item.id === clipId);
    if (clip) await onPlayClip(clip);
  }

  async function onReviewCreatorSkillClaim(index: number, decision: 'source_checked' | 'label_checked' | 'needs_changes', note: string) {
    const clipId = selectedCreatorSkillEdit.value?.clipId;
    if (!clipId) return;
    try {
      const { reviewCreatorSkillClaim } = await import('@/services/creatorSkillClaimReviewDesktop');
      selectedCreatorSkillEdit.value = await reviewCreatorSkillClaim(clipId, index, decision, note);
    } catch (error) {
      showError('Could not save claim review', error instanceof Error ? error.message : String(error));
    }
  }

  async function onReviewCreatorSkillFootage(index: number, decision: 'frame_checked' | 'needs_changes', note: string) {
    const clipId = selectedCreatorSkillEdit.value?.clipId;
    if (!clipId) return;
    try {
      const { reviewCreatorSkillFootage } = await import('@/services/creatorSkillClaimReviewDesktop');
      selectedCreatorSkillEdit.value = await reviewCreatorSkillFootage(clipId, index, decision, note);
    } catch (error) {
      showError('Could not save footage review', error instanceof Error ? error.message : String(error));
    }
  }

  async function onReviewCreatorSkillFinding(finding: { reviewer: string; severity: 'fix_first' | 'should_fix' | 'ok'; outputTime: number; finding: string }) {
    const clipId = selectedCreatorSkillEdit.value?.clipId;
    if (!clipId) return;
    try {
      const { reviewCreatorSkillIndependentFinding } = await import('@/services/creatorSkillClaimReviewDesktop');
      selectedCreatorSkillEdit.value = await reviewCreatorSkillIndependentFinding(clipId, finding);
    } catch (error) {
      showError('Could not save reviewer finding', error instanceof Error ? error.message : String(error));
    }
  }
  async function onReviewCreatorSkillSignoff(input: { reviewer: string; note: string }) {
    const clipId = selectedCreatorSkillEdit.value?.clipId;
    if (!clipId) return;
    try {
      const { signOffCreatorSkillIndependentReview } = await import('@/services/creatorSkillClaimReviewDesktop');
      selectedCreatorSkillEdit.value = await signOffCreatorSkillIndependentReview(clipId, input);
    } catch (error) {
      showError('Could not save reviewer signoff', error instanceof Error ? error.message : String(error));
    }
  }

  async function onRetryCreatorSkillEdit() {
    const clipId = selectedClipId.value;
    if (!clipId) return;
    try {
      const { retryCreatorSkillEdit } = await import('@/services/creator-skill-worker');
      await retryCreatorSkillEdit(clipId);
      selectedCreatorSkillEdit.value = await getCreatorSkillEdit(clipId);
    } catch (error) {
      showError('Clippster Skill retry failed', error instanceof Error ? error.message : String(error));
    }
  }

  async function onApproveCreatorSkillEdits() {
    const sessionId = selectedCreatorSkillEdit.value?.detectionSessionId;
    if (!sessionId) return;
    try {
      const { confirmCreatorSkillEdits } = await import('@/services/creatorSkillApproval');
      await confirmCreatorSkillEdits([sessionId], props.project?.parent_id, error => showError('Clippster Skill edit failed', error instanceof Error ? error.message : String(error)));
      selectedCreatorSkillEdit.value = await getCreatorSkillEdit(selectedCreatorSkillEdit.value!.clipId);
    } catch (error) {
      showError('Could not start pre-editing', error instanceof Error ? error.message : String(error));
    }
  }

  async function onSaveCreatorSkillCaptions() {
    const captionsPath = selectedCreatorSkillEdit.value?.edited?.captionsPath;
    if (!captionsPath) return;
    try {
      await saveCreatorSkillBinaryFile(captionsPath, `${selectedCreatorSkillEdit.value?.clipId ?? 'clip'}.srt`, 'Save draft captions', 'SubRip captions', 'srt');
    } catch (error) {
      showError('Could not save draft captions', error instanceof Error ? error.message : String(error));
    }
  }

  async function creatorSkillDocumentContents(edit: CreatorSkillClipEdit): Promise<Record<string, string>> {
      const item = edit.playbookPackage;
      if (!item) return {};
      const { creatorSkillDocuments } = await import('@/services/creatorSkillDocuments');
      const timeline = edit.edited?.timeline;
      const shots = timeline && typeof timeline === 'object' && 'shots' in timeline ? timeline.shots : null;
      const durationSeconds = Array.isArray(shots) && shots.every(shot => Number.isFinite(shot?.duration) && shot.duration > 0)
        ? shots.reduce((total, shot) => total + shot.duration, 0) : undefined;
      const availableFiles = [
        ...(edit.edited?.path ? ['Edited master MP4'] : []),
        ...(edit.edited?.captionsPath ? ['Draft captions SRT'] : []),
        ...(edit.edited?.contactSheetPath ? ['Visual contact sheet JPEG'] : []),
        ...(edit.edited?.phonePreviewPath ? ['Phone preview MP4'] : []),
        ...(edit.edited?.noMusicPath ? ['No-music edited master MP4'] : []),
        ...(edit.edited?.tiktokSafePath ? ['TikTok cut before sponsor read MP4'] : []),
        ...(edit.edited?.tiktokCaptionsPath ? ['Sponsor-free TikTok captions SRT'] : []),
        ...(edit.thumbnailVariants?.map(variant => `Thumbnail review draft ${String.fromCharCode(65 + variant.index)} PNG`) ?? []),
        ...(edit.sourceCaptures?.map(capture => `Public ${capture.kind} page capture ${capture.index + 1} TXT`) ?? []),
        ...(edit.sourceCaptures?.filter(capture => capture.screenshotPath).map(capture => `Static public page screenshot ${capture.index + 1} PNG`) ?? []),
        ...CREATOR_SKILL_DOCUMENT_NAMES,
      ];
      return creatorSkillDocuments(item, { selectedVersion: edit.selectedVersion, durationSeconds, availableFiles, reviewItems: edit.reviewItems, rawClipMd5: edit.rawClipMd5, masterMd5: edit.edited?.masterMd5, sourceCaptures: edit.sourceCaptures, claimEvidence: edit.claimEvidence, speechDiff: edit.edited?.speechDiff, soundScan: edit.edited?.soundScan, creatorProfile: edit.creatorProfile });
  }

  async function onSaveCreatorSkillDocuments() {
    const edit = selectedCreatorSkillEdit.value;
    if (!edit?.playbookPackage) return;
    try {
      const [{ open }, { writeTextFile }, { join }] = await Promise.all([import('@tauri-apps/plugin-dialog'), import('@tauri-apps/plugin-fs'), import('@tauri-apps/api/path')]);
      const folder = await open({ title: 'Choose a folder for the Clippster Skill playbook', directory: true, multiple: false });
      if (typeof folder !== 'string') return;
      for (const [name, content] of Object.entries(await creatorSkillDocumentContents(edit))) await writeTextFile(await join(folder, name), content);
    } catch (error) {
      showError('Could not save playbook files', error instanceof Error ? error.message : String(error));
    }
  }

  async function onSaveCreatorSkillDelivery() {
    const edit = selectedCreatorSkillEdit.value;
    if (!edit?.playbookPackage || !edit.edited?.path) return;
    try {
      const [{ open }, { mkdir, copyFile, writeTextFile }, { join }] = await Promise.all([import('@tauri-apps/plugin-dialog'), import('@tauri-apps/plugin-fs'), import('@tauri-apps/api/path')]);
      const parent = await open({ title: 'Choose where to save the full Clippster Skill delivery', directory: true, multiple: false });
      if (typeof parent !== 'string') return;
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      const folder = await join(parent, `${stamp}-${edit.clipId}`);
      await mkdir(folder);
      const rawPath = await invoke<string>('get_editor_clip_extract_path', { projectId: `creator-skill-${edit.detectionSessionId}`, clipId: edit.clipId });
      const assets = [
        { name: 'raw.mp4', path: rawPath, expected: edit.rawClipMd5 },
        { name: 'edited-master.mp4', path: edit.edited.path, expected: edit.edited.masterMd5 },
        ...(edit.edited.captionsPath ? [{ name: 'captions.srt', path: edit.edited.captionsPath }] : []),
        ...(edit.edited.contactSheetPath ? [{ name: 'contact-sheet.jpg', path: edit.edited.contactSheetPath }] : []),
        ...(edit.edited.phonePreviewPath ? [{ name: 'phone-preview.mp4', path: edit.edited.phonePreviewPath }] : []),
        ...(edit.edited.noMusicPath ? [{ name: 'edited-no-music.mp4', path: edit.edited.noMusicPath }] : []),
        ...(edit.edited.tiktokSafePath ? [{ name: 'tiktok-no-sponsor.mp4', path: edit.edited.tiktokSafePath }] : []),
        ...(edit.edited.tiktokCaptionsPath ? [{ name: 'tiktok-no-sponsor.srt', path: edit.edited.tiktokCaptionsPath }] : []),
        ...(edit.thumbnailCandidates?.map((candidate, index) => ({ name: `thumbnail-source-frames/${index}.jpg`, path: candidate.path })) ?? []),
        ...(edit.thumbnailVariants?.map(variant => ({ name: `thumbnails/${String.fromCharCode(65 + variant.index)}.png`, path: variant.path })) ?? []),
        ...(edit.sourceCaptures?.map(capture => ({ name: `source-captures/${capture.index}.txt`, path: capture.path })) ?? []),
        ...(edit.sourceCaptures?.filter(capture => capture.screenshotPath).map(capture => ({ name: `source-captures/${capture.index}.png`, path: capture.screenshotPath! })) ?? []),
      ];
      const manifest: string[] = ['# Delivery checksums', '', `Exported: ${new Date().toISOString()}`, 'MD5 is verified after each local copy. The original Raw and Edited files remain in the project.', ''];
      for (const asset of assets) {
        const parts = asset.name.split('/');
        if (parts.length > 1) await mkdir(await join(folder, parts[0]), { recursive: true });
        const destination = await join(folder, ...parts);
        const sourceHash = await invoke<string>('hash_creator_skill_file', { filePath: asset.path });
        if ('expected' in asset && asset.expected && sourceHash !== asset.expected) throw new Error(`${asset.name} has changed since the edit was prepared. Review the current file before delivery.`);
        await copyFile(asset.path, destination);
        const deliveredHash = await invoke<string>('hash_creator_skill_file', { filePath: destination });
        if (deliveredHash !== sourceHash) throw new Error(`${asset.name} changed during transfer. The delivery folder is incomplete.`);
        manifest.push(`${deliveredHash}  ${asset.name}`);
      }
      for (const [name, content] of Object.entries(await creatorSkillDocumentContents(edit))) {
        const destination = await join(folder, name);
        await writeTextFile(destination, content);
        manifest.push(`${await invoke<string>('hash_creator_skill_file', { filePath: destination })}  ${name}`);
      }
      await writeTextFile(await join(folder, 'checksums.md'), `${manifest.join('\n')}\n`);
    } catch (error) {
      showError('Could not save full delivery', error instanceof Error ? error.message : String(error));
    }
  }

  async function onSaveCreatorSkillThumbnail(variant: { path: string; index: number; headline: string }) {
    try {
      await saveCreatorSkillBinaryFile(variant.path, `${selectedCreatorSkillEdit.value?.clipId ?? 'clip'}-thumbnail-${String.fromCharCode(65 + variant.index)}.png`, 'Save thumbnail review draft', 'PNG image', 'png');
    } catch (error) {
      showError('Could not save thumbnail draft', error instanceof Error ? error.message : String(error));
    }
  }

  async function onSaveCreatorSkillContactSheet() {
    const path = selectedCreatorSkillEdit.value?.edited?.contactSheetPath;
    if (!path) return;
    try {
      await saveCreatorSkillBinaryFile(path, `${selectedCreatorSkillEdit.value?.clipId ?? 'clip'}-contact-sheet.jpg`, 'Save visual contact sheet', 'JPEG image', 'jpg');
    } catch (error) {
      showError('Could not save visual contact sheet', error instanceof Error ? error.message : String(error));
    }
  }

  async function onSaveCreatorSkillPhonePreview() {
    const path = selectedCreatorSkillEdit.value?.edited?.phonePreviewPath;
    if (!path) return;
    try {
      await saveCreatorSkillBinaryFile(path, `${selectedCreatorSkillEdit.value?.clipId ?? 'clip'}-phone-preview.mp4`, 'Save phone preview', 'MP4 video', 'mp4');
    } catch (error) {
      showError('Could not save phone preview', error instanceof Error ? error.message : String(error));
    }
  }

  async function onSaveCreatorSkillTikTokCut() {
    const path = selectedCreatorSkillEdit.value?.edited?.tiktokSafePath;
    if (!path) return;
    try {
      await saveCreatorSkillBinaryFile(path, `${selectedCreatorSkillEdit.value?.clipId ?? 'clip'}-tiktok-no-sponsor.mp4`, 'Save sponsor-free TikTok cut', 'MP4 video', 'mp4');
    } catch (error) {
      showError('Could not save TikTok cut', error instanceof Error ? error.message : String(error));
    }
  }

  async function onSaveCreatorSkillTikTokCaptions() {
    const path = selectedCreatorSkillEdit.value?.edited?.tiktokCaptionsPath;
    if (!path) return;
    try {
      await saveCreatorSkillBinaryFile(path, `${selectedCreatorSkillEdit.value?.clipId ?? 'clip'}-tiktok-no-sponsor.srt`, 'Save TikTok cut captions', 'SubRip captions', 'srt');
    } catch (error) {
      showError('Could not save TikTok captions', error instanceof Error ? error.message : String(error));
    }
  }

  async function onSaveCreatorSkillSourceCapture(capture: { path: string; index: number }) {
    try {
      await saveCreatorSkillBinaryFile(capture.path, `${selectedCreatorSkillEdit.value?.clipId ?? 'clip'}-source-${capture.index}.txt`, 'Save public source capture', 'Text document', 'txt');
    } catch (error) {
      showError('Could not save source capture', error instanceof Error ? error.message : String(error));
    }
  }

  async function saveCreatorSkillBinaryFile(path: string, defaultPath: string, title: string, filterName: string, extension: string) {
    const [{ save }, { readFile, writeFile }] = await Promise.all([import('@tauri-apps/plugin-dialog'), import('@tauri-apps/plugin-fs')]);
    const destination = await save({ title, defaultPath, filters: [{ name: filterName, extensions: [extension] }] });
    if (destination) await writeFile(destination, await readFile(path));
  }

  // Timeline clips state
  const timelineClips = ref<any[]>([]);
  const sourceTimelineClips = ref<ClipWithVersion[]>([]);
  const allProjectClips = ref<any[]>([]);

  /**
   * When false, the loaded file timeline is 0-based (built export). Do not subtract source segment start for clip text timing.
   * When true, currentTime is absolute in the project source video (normal VOD + manual clip after 0-based segment replace uses start 0).
   */
  const workspaceVideoTimeIsSourceAbsolute = ref(true);

  function getTimelineClipById(id: string | null): any | null {
    if (!id) return null;
    return (
      timelineClips.value.find((c: any) => c.id === id) ?? allProjectClips.value.find((c: any) => c.id === id) ?? null
    );
  }

  const subtitleTargetClips = computed(() => {
    return allProjectClips.value.length > 0 ? allProjectClips.value : timelineClips.value;
  });

  const subtitleEditorClips = computed(() => {
    if (subtitleEditorClipIds.value.length === 0) return subtitleTargetClips.value;
    const resolved = subtitleEditorClipIds.value.map((clipId) => getTimelineClipById(clipId)).filter(Boolean);
    // Fallback stubs so Save still works if the clip isn't in timeline/project lists yet.
    if (resolved.length > 0) return resolved;
    return subtitleEditorClipIds.value.map((id) => ({ id }));
  });

  function onSubtitleEditorOpenChange(open: boolean) {
    showSubtitleEditorDialog.value = open;
    if (!open) subtitleEditorClipIds.value = [];
  }

  /** Timeline + DB clips often expose `current_version_segments`; older paths used `segments` only. */
  function getClipTimelineSegments(clip: any): any[] {
    const raw = clip?.current_version_segments || clip?.segments;
    return Array.isArray(raw) && raw.length > 0 ? raw : [];
  }

  function getClipDurationFromTimelineClip(clip: any): number {
    const segments = getClipTimelineSegments(clip);
    if (!segments.length) return Math.max(0.1, Number(clip?.total_duration) || 3);
    return segments.reduce((sum: number, s: any) => sum + (s.end_time - s.start_time), 0);
  }

  function getClipAbsoluteStartFromTimelineClip(clip: any): number | null {
    const segments = getClipTimelineSegments(clip);
    if (!segments.length) return null;
    return segments[0].source_start_time ?? segments[0].start_time;
  }

  /** Source-timeline [start, end) for a clip; used to align subtitles with built 0-based playback. */
  function getClipSourceTimeWindow(clip: any): { start: number; end: number } | null {
    const segs = getClipTimelineSegments(clip);
    if (segs.length > 0) {
      const first = segs[0];
      const last = segs[segs.length - 1];
      const sourceStart = first.source_start_time ?? first.start_time;
      const sourceEnd = last.source_end_time ?? last.end_time;
      if (sourceEnd > sourceStart) return { start: sourceStart, end: sourceEnd };
    }

    const versionStart = clip?.current_version_start_time ?? clip?.start_time;
    const versionEnd = clip?.current_version_end_time ?? clip?.end_time;
    if (versionStart !== undefined && versionEnd !== undefined && versionEnd > versionStart) {
      return { start: versionStart, end: versionEnd };
    }

    return null;
  }

  const textBoxContextClipId = computed(() => {
    if (rightPanelTab.value === 'text' && selectedClipId.value) return selectedClipId.value;
    return currentlyPlayingClipId.value || lastPlayedClipId.value || selectedClipId.value || null;
  });

  /** Player reads overlay from timeline clip JSON (kept in sync when editing). */
  const clipTextBoxForVideoPlayer = computed((): ClipTextBoxState | null => {
    const id = textBoxContextClipId.value;
    if (!id) return null;
    const clip = getTimelineClipById(id);
    if (!clip) return null;
    return parseClipTextOverlayJson(clip.clip_text_overlay);
  });

  /** Drag/resize handles whenever the visible clip has an enabled text box (like subtitles). */
  const clipTextBoxPlayerInteractive = computed(() => Boolean(clipTextBoxForVideoPlayer.value?.enabled));

  const clipTextBoxAbsoluteStart = computed((): number | null => {
    if (!workspaceVideoTimeIsSourceAbsolute.value) return null;
    const clip = getTimelineClipById(textBoxContextClipId.value);
    return getClipAbsoluteStartFromTimelineClip(clip);
  });

  const selectedClipDurationForTextBox = computed(() => {
    const clip = getTimelineClipById(selectedClipId.value);
    return clip ? getClipDurationFromTimelineClip(clip) : 3;
  });

  // Hover state for bidirectional highlighting
  const hoveredClipId = ref<string | null>(null);
  const hoveredTimelineClipId = ref<string | null>(null);

  // Component refs for scrolling
  const mediaPanelRef = ref<InstanceType<typeof MediaPanel> | null>(null);
  const timelineRef = ref<InstanceType<typeof Timeline> | null>(null);

  // Video player section ref for fullscreen
  const videoPlayerSectionRef = ref<HTMLElement | null>(null);
  const isFullscreen = ref(false);

  // Aspect ratio state
  const selectedAspectRatio = ref({ width: 16, height: 9 });

  // Preview aspect ratio for video player (separate from selectedAspectRatio used for framing)
  const previewAspectRatio = ref<string>('16:9');

  // Social overlay state
  const activeSocialOverlay = ref<SocialOverlayPreset | null>(null);

  // VOD preset config state
  const vodPresetConfig = ref<ActiveVodPresetConfig | null>(null);

  /** When preset was seeded from creator profile, pre-fill detection dialog subtitle toggle + preset. */
  const detectionSubtitleDefaults = computed(() => {
    const subs = vodPresetConfig.value?.subtitleDefaults;
    if (!subs) return null;
    const presetId = (subs.selectedPresetId && String(subs.selectedPresetId).trim()) || 'tiktok-bold';
    return {
      enabled: subs.enabled !== false,
      presetId,
    };
  });

  /**
   * Full subtitle defaults for workspace preview / editor.
   * An active VOD pre-edit is an explicit project snapshot, so it wins over live creator profile
   * defaults that may have changed since the VOD was configured.
   */
  const subtitleEditorDefaultSettings = computed((): SubtitleSettings | null => {
    const vodSubs = vodPresetConfig.value?.subtitleDefaults;
    if (vodSubs && typeof vodSubs === 'object') {
      return JSON.parse(JSON.stringify(vodSubs)) as SubtitleSettings;
    }
    const parsed = parseCreatorClipBuildDefaults(creatorProfile.value?.clip_build_defaults ?? null);
    const profileSubs = parsed?.subtitleDefaults;
    if (profileSubs && typeof profileSubs === 'object') {
      return JSON.parse(JSON.stringify(profileSubs)) as SubtitleSettings;
    }
    return null;
  });

  /**
   * Built clip files are already full composites (blur + sharp 9:16). Applying VOD framing again
   * stacks "Use 16:9" on top → nested 9:16 look.
   */
  const workspacePlaybackIsBuiltExport = ref(false);
  const loadedVideoDimensions = ref<{ width: number; height: number } | null>(null);
  const videoPlayerAspectRatio = computed(() =>
    workspacePlaybackIsBuiltExport.value && loadedVideoDimensions.value
      ? loadedVideoDimensions.value
      : selectedAspectRatio.value,
  );

  /** Full framing config for VideoPlayer (Use 16:9 blur path + POI regions use `framing-regions`). */
  const vodManualFramingConfigForPlayer = computed((): ManualFramingConfig | null => {
    if (workspacePlaybackIsBuiltExport.value) return null;
    const fc = vodPresetConfig.value?.framingConfig;
    if (!fc) return null;
    if (previewAspectRatio.value === '16:9') return null;
    return fc;
  });

  // VOD framing focal point override (computed from framing regions)
  const vodFocalPointOverride = ref<{ x: number; y: number } | null>(null);

  // Watermark settings state
  const watermarkSettings = ref<WatermarkSettings>({
    enabled: false,
    watermarkId: null,
    positionX: 12,
    positionY: 92,
    opacity: 80,
    scale: 20,
  });

  // Current watermark image data (for VideoPlayer)
  const currentWatermarkData = ref<{ dataUrl: string; width?: number; height?: number } | null>(null);
  const currentWatermarkId = ref<string | null>(null);

  // Helper to normalize aspect ratio string
  const normalizedAspectRatio = computed(() => {
    const { width, height } = selectedAspectRatio.value;
    const ratio = width / height;
    if (Math.abs(ratio - 16 / 9) < 0.01) return '16:9';
    if (Math.abs(ratio - 9 / 16) < 0.01) return '9:16';
    if (Math.abs(ratio - 1) < 0.01) return '1:1';
    if (Math.abs(ratio - 4 / 5) < 0.01) return '4:5';
    return `${width}:${height}`;
  });

  // Available aspect ratios for preview dropdown (16:9 + VOD preset ratios)
  const availablePreviewRatios = computed(() => {
    const ratios = ['16:9']; // Always include source ratio

    if (vodPresetConfig.value?.framingConfig) {
      // Add the target aspect ratio from VOD preset
      const targetRatio = vodPresetConfig.value.targetAspectRatio;
      if (targetRatio && !ratios.includes(targetRatio)) {
        ratios.push(targetRatio);
      }
    }

    return ratios;
  });

  // Aspect ratio options for CustomDropdown component
  const aspectRatioOptions = computed(() => {
    return availablePreviewRatios.value.map((ratio) => ({
      label: ratio,
      value: ratio,
    }));
  });

  // Check if current aspect ratio is 9:16 (vertical)
  const is916 = computed(() => previewAspectRatio.value === '9:16');

  // Framing regions for the current preview aspect (stacked POI layout). When regions exist, VideoPlayer
  // composites them (including uploaded media); "Use 16:9" single-box preview only applies when there are no regions.
  const currentFramingRegions = computed(() => {
    if (workspacePlaybackIsBuiltExport.value) {
      return undefined;
    }
    if (previewAspectRatio.value === '16:9') {
      return undefined; // No framing for source ratio
    }

    const fc = vodPresetConfig.value?.framingConfig;
    if (fc && vodPresetConfig.value?.targetAspectRatio === previewAspectRatio.value && fc.regions?.length) {
      return fc.regions;
    }

    return undefined;
  });

  // Convert aspect ratio string to {width, height} object
  const parseAspectRatio = (ratio: string) => {
    const [width, height] = ratio.split(':').map(Number);
    return { width, height };
  };

  // Update preview aspect ratio and apply to video player
  const setPreviewAspectRatio = (ratio: string) => {
    previewAspectRatio.value = ratio;
    selectedAspectRatio.value = parseAspectRatio(ratio);
  };

  // Watch for preview aspect ratio changes from CustomDropdown
  watch(previewAspectRatio, (newRatio) => {
    if (newRatio) {
      selectedAspectRatio.value = parseAspectRatio(newRatio);
    }
  });

  // Hide social overlay when switching away from 9:16
  watch(is916, (val) => {
    if (!val) {
      activeSocialOverlay.value = null;
    }
  });

  // Watch for settings or aspect ratio changes to load correct watermark data
  watch(
    [watermarkSettings, normalizedAspectRatio],
    async ([settings, aspectRatioStr]) => {
      console.log('[ProjectWorkspaceDialog] Watermark watcher triggered:', {
        enabled: settings.enabled,
        watermarkId: settings.watermarkId,
        aspectRatio: aspectRatioStr,
        currentWatermarkData: !!currentWatermarkData.value,
      });

      if (!settings.enabled) {
        console.log('[ProjectWorkspaceDialog] Watermark disabled, clearing data');
        currentWatermarkData.value = null;
        currentWatermarkId.value = null;
        return;
      }

      // Determine target watermark ID (may be different per aspect ratio)
      let targetId = settings.watermarkId;
      const perRatio = settings.perRatioSettings;

      // Skip per-ratio watermark ID overrides when the top-level watermark is an org-asset.
      // For org-asset watermarks (e.g. free tier admin branding), per-ratio configs only
      // carry position data — the watermarkId inside them is the admin's local SQLite UUID
      // which free tier users do not have in their database.
      const isOrgAsset = targetId?.startsWith('org-asset-');
      if (!isOrgAsset && perRatio && perRatio[aspectRatioStr as keyof typeof perRatio]) {
        const config = perRatio[aspectRatioStr as keyof typeof perRatio];
        if (config && config.watermarkId) {
          targetId = config.watermarkId;
          console.log('[ProjectWorkspaceDialog] Using per-ratio watermark ID:', targetId, 'for', aspectRatioStr);
        }
      }

      // Only reload if the watermark ID changed
      if (targetId !== currentWatermarkId.value) {
        console.log('[ProjectWorkspaceDialog] Watermark ID changed, loading:', targetId);
        currentWatermarkId.value = targetId;
        // Use loadWatermarkDataById which handles both local and org-asset watermarks
        await loadWatermarkDataById(targetId);
      } else {
        console.log('[ProjectWorkspaceDialog] Watermark ID unchanged, skipping reload');
      }
    },
    { deep: true, immediate: true }
  );

  watch(
    vodPresetConfig,
    async (config) => {
      if (!props.modelValue || !config) return;

      if (config.watermarkMode === 'custom' && config.customWatermarkSettings) {
        const presetWatermark: WatermarkSettings = {
          ...JSON.parse(JSON.stringify(config.customWatermarkSettings)),
          enabled: true,
        };
        await nextTick();
        mediaPanelRef.value?.setWatermarkSettings(presetWatermark);
        await onWatermarkSettingsChanged(presetWatermark);
      } else if (config.watermarkMode === 'none') {
        const cleared: WatermarkSettings = {
          enabled: false,
          watermarkId: null,
          positionX: 12,
          positionY: 92,
          opacity: 80,
          scale: 20,
          perRatioSettings: null,
        };
        await nextTick();
        mediaPanelRef.value?.setWatermarkSettings(cleared);
        await onWatermarkSettingsChanged(cleared);
      }
    },
    { deep: true }
  );

  // Creator profile associated with this project (for preconfiguring settings)
  const creatorProfile = ref<CreatorProfileWithLinks | null>(null);
  const creatorProfileServerId = ref<number | null>(null);

  // Creator profile default intro/outro (auto-applied when building clips)
  const creatorDefaultIntro = ref<IntroOutro | null>(null);
  const creatorDefaultOutro = ref<IntroOutro | null>(null);

  // Use video player composable
  const projectRef = computed(() => props.project);

  // Use transcript data composable
  const { transcriptData, loadTranscriptData } = useTranscriptData(computed(() => props.project?.id || null));
  const activeClipTranscriptData = ref<{
    clipId: string;
    transcript: any;
    segments: any[];
    words: WordInfo[];
    whisperSegments: WhisperSegment[];
    timeBase?: 'clip-relative' | 'source-absolute';
  } | null>(null);

  // Store active subtitle settings (persists during playback even if currentlyPlayingClipId is cleared)
  const activeSubtitleSettings = ref<any>(undefined);
  const activeSubtitleSettingsClipId = ref<string | null>(null);

  /**
   * True when DB subtitle_position_* reflect a deliberate user drag/resize in the workspace.
   * Detection used to mirror preset bottom coords (50, 85) into columns; that must not block
   * creator clip defaults from applying.
   */
  function clipSubtitlePositionLooksUserPlaced(clip: {
    subtitle_position_x?: number | null;
    subtitle_position_y?: number | null;
  }): boolean {
    const x = clip.subtitle_position_x;
    const y = clip.subtitle_position_y;
    if (y == null && x == null) return false;
    // Classic bottom default mirrored by old detection — not a user drag.
    if (x != null && y != null && Math.abs(x - 50) < 0.5 && Math.abs(y - 85) < 0.5) return false;
    return true;
  }

  /** Merge VOD/creator subtitle defaults with per-preview-ratio overrides — main VOD playback before a clip is selected. */
  function mergePlaybackSubtitleDefaults(): SubtitleSettings | null {
    const base = subtitleEditorDefaultSettings.value;
    if (!base) return null;
    const ratio = previewAspectRatio.value;
    const ov = base.perRatioConfigs?.[ratio];
    const merged: SubtitleSettings = {
      ...JSON.parse(JSON.stringify(base)),
      enabled: true,
    };
    if (ov) {
      Object.assign(merged, ov);
      const yFromPos = ov.position?.y;
      if (yFromPos != null && Number.isFinite(yFromPos)) {
        merged.positionPercentage = yFromPos;
      }
    }
    return merged;
  }

  function applyWorkspacePlaybackSubtitleDefaults() {
    const m = mergePlaybackSubtitleDefaults();
    if (m) activeSubtitleSettings.value = m;
  }

  /**
   * After loading a clip's preset/subtitle_settings, apply creator/VOD layout for the current preview
   * ratio so detection presets (which default to bottom 85%) don't hide profile positioning.
   * Skips layout when the user dragged subs for this clip (subtitle_position_x/y set in DB).
   */
  function applyWorkspaceLayoutToClipPlaybackSettings(
    clipSettings: SubtitleSettings,
    layoutDefaults: SubtitleSettings | null,
    fullClip: {
      subtitle_position_x?: number | null;
      subtitle_position_y?: number | null;
      subtitle_position_width?: number | null;
    }
  ): SubtitleSettings {
    if (!layoutDefaults) return clipSettings;
    const userMovedSubtitleBoxXY = clipSubtitlePositionLooksUserPlaced(fullClip);
    const ratio = previewAspectRatio.value;
    const layoutPr = layoutDefaults.perRatioConfigs?.[ratio];
    const clipPr = clipSettings.perRatioConfigs?.[ratio];
    const layoutY = layoutPr?.position?.y ?? layoutPr?.positionPercentage ?? layoutDefaults.positionPercentage;
    const layoutMaxW = layoutPr?.maxWidth ?? layoutDefaults.maxWidth;

    const merged: SubtitleSettings = {
      ...clipSettings,
      perRatioConfigs: {
        ...(layoutDefaults.perRatioConfigs ?? {}),
        ...(clipSettings.perRatioConfigs ?? {}),
      },
    };

    // VideoPlayer resolves Y from perRatioConfigs[ratio].position before positionPercentage;
    // clip preset JSON often stores bottom coords there — overlay creator/VOD ratio row on top.
    if (!userMovedSubtitleBoxXY) {
      if (layoutPr != null) {
        merged.perRatioConfigs = {
          ...merged.perRatioConfigs,
          [ratio]: { ...(clipPr ?? {}), ...layoutPr },
        };
      } else if (layoutY != null && Number.isFinite(layoutY)) {
        merged.perRatioConfigs = {
          ...merged.perRatioConfigs,
          [ratio]: {
            ...(clipPr ?? {}),
            fontSize: clipPr?.fontSize ?? layoutDefaults.fontSize ?? clipSettings.fontSize,
            positionPercentage: layoutY,
            position: {
              x: clipPr?.position?.x ?? 50,
              y: layoutY,
            },
          },
        };
      }
      if (layoutY != null && Number.isFinite(layoutY)) {
        merged.positionPercentage = layoutY;
      }
    }

    if (fullClip.subtitle_position_width == null && layoutMaxW != null) {
      merged.maxWidth = layoutMaxW;
      const r = merged.perRatioConfigs?.[ratio];
      if (r != null && merged.perRatioConfigs) {
        merged.perRatioConfigs = {
          ...merged.perRatioConfigs,
          [ratio]: { ...r, maxWidth: layoutMaxW },
        };
      }
    }
    return merged;
  }

  watch(
    [previewAspectRatio, subtitleEditorDefaultSettings, vodPresetConfig],
    () => {
      if (!props.modelValue || !subtitleEditorDefaultSettings.value) return;
      const clipId = currentlyPlayingClipId.value;
      if (clipId) {
        const c = timelineClips.value.find((x: any) => x.id === clipId);
        if (c?.subtitle_enabled) return;
      }
      applyWorkspacePlaybackSubtitleDefaults();
    },
    { deep: true }
  );

  /**
   * Subtitle box position for VideoPlayer.
   * Only use clip DB x/y when the user actually moved the box (columns set). `subtitle_position_width`
   * alone is often seeded from presets; treating it as "saved position" forced y ?? 85 and pinned
   * subs to the bottom of the 9:16 canvas instead of creator/VOD top layout.
   * Otherwise use merged creator/VOD defaults (including perRatioConfigs for the preview aspect).
   */
  const activeSubtitlePosition = computed(() => {
    const playingId = currentlyPlayingClipId.value;
    const clip = playingId ? timelineClips.value.find((c: any) => c.id === playingId) : null;
    const userSavedSubtitleXY = clip && activeSubtitleSettings.value && clipSubtitlePositionLooksUserPlaced(clip);

    if (userSavedSubtitleXY && clip) {
      return {
        x: clip.subtitle_position_x ?? 50,
        y: clip.subtitle_position_y ?? 85,
        width: clip.subtitle_position_width ?? null,
      };
    }

    const s = activeSubtitleSettings.value as SubtitleSettings | undefined;
    if (!s) return null;
    const ratioKey = previewAspectRatio.value;
    const pr = s.perRatioConfigs?.[ratioKey];
    const y = pr?.position?.y ?? pr?.positionPercentage ?? s.positionPercentage ?? 85;
    const x = pr?.position?.x ?? 50;
    const w =
      clip?.subtitle_position_width != null ? clip.subtitle_position_width : (pr?.maxWidth ?? s.maxWidth ?? null);
    return { x, y, width: w };
  });

  /**
   * The preview renders subtitle geometry from `subtitleInitialPosition`, while clip build/export
   * reads JSON settings. Keep the build prop hydrated with the exact computed preview geometry.
   */
  const buildSubtitleSettingsForActivePreview = computed((): SubtitleSettings | null => {
    const settings = activeSubtitleSettings.value as SubtitleSettings | undefined;
    if (!settings) return null;

    const previewPosition = activeSubtitlePosition.value;
    if (!previewPosition) return JSON.parse(JSON.stringify(settings)) as SubtitleSettings;

    const ratio = previewAspectRatio.value;
    const next = JSON.parse(JSON.stringify(settings)) as SubtitleSettings;
    const { perRatioConfigs: _perRatioConfigs, ...settingsForRatio } = next;
    const existingPr = (next.perRatioConfigs?.[ratio] ?? {}) as Partial<SubtitleOverride>;
    const width = previewPosition.width ?? existingPr.maxWidth ?? next.maxWidth;

    next.positionPercentage = previewPosition.y;
    next.maxWidth = width;
    next.perRatioConfigs = {
      ...(next.perRatioConfigs ?? {}),
      [ratio]: {
        ...existingPr,
        ...settingsForRatio,
        position: { x: previewPosition.x, y: previewPosition.y },
        positionPercentage: previewPosition.y,
        maxWidth: width,
      },
    };

    return next;
  });

  function parseWhisperSegmentsForWorkspace(rawJson: string): WhisperSegment[] {
    try {
      const data = JSON.parse(rawJson);
      const segments: WhisperSegment[] = [];

      if (data.segments && Array.isArray(data.segments)) {
        data.segments.forEach((segment: any, index: number) => {
          if (segment.start === undefined || segment.end === undefined) return;

          const segmentWords = Array.isArray(segment.words)
            ? segment.words
                .filter((word: any) => word.word && word.start !== undefined && word.end !== undefined)
                .map((word: any) => ({
                  word: String(word.word).trim(),
                  start: Number(word.start) || 0,
                  end: Number(word.end) || 0,
                  confidence: word.confidence,
                }))
            : undefined;

          segments.push({
            id: segment.id !== undefined ? segment.id : index,
            start: Number(segment.start) || 0,
            end: Number(segment.end) || 0,
            text: segment.text || '',
            words: segmentWords && segmentWords.length > 0 ? segmentWords : undefined,
          });
        });
      }

      if (segments.length === 0) {
        const words = parseTranscriptToWords(rawJson);
        if (words.length > 0) {
          segments.push({
            id: 0,
            start: words[0].start,
            end: words[words.length - 1].end,
            text: words
              .map((word) => word.word)
              .join(' ')
              .trim(),
            words,
          });
        }
      }

      return segments;
    } catch (error) {
      console.error('[ProjectWorkspaceDialog] Failed to parse clip transcript segments:', error);
      return [];
    }
  }

  function normalizeTranscriptToken(value: string): string {
    return value.toLowerCase().replace(/[^a-z0-9]/g, '');
  }

  function tokenizeForTranscriptMatch(text: string): string[] {
    return text.split(/\s+/).map(normalizeTranscriptToken).filter(Boolean);
  }

  function extractPlainTranscriptText(value: unknown): string {
    if (typeof value !== 'string') return '';
    const trimmed = value.trim();
    if (!trimmed) return '';

    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (typeof parsed?.text === 'string') return parsed.text.trim();
        if (Array.isArray(parsed?.segments)) {
          return parsed.segments
            .map((segment: any) => segment?.text)
            .filter(Boolean)
            .join(' ')
            .trim();
        }
      } catch {
        // Plain transcript text can legitimately look JSON-ish.
      }
    }

    return trimmed;
  }

  function getClipAnchorTranscriptText(clip: any): string {
    const segments = getClipTimelineSegments(clip);
    for (const segment of segments) {
      const text = extractPlainTranscriptText(segment?.transcript);
      if (text) return text;
    }

    return (
      extractPlainTranscriptText(clip?.combined_transcript) ||
      extractPlainTranscriptText(clip?.current_version_description) ||
      extractPlainTranscriptText(clip?.description)
    );
  }

  function findTranscriptAnchorOffset(clip: any, words: WordInfo[]): number {
    const anchorTokens = tokenizeForTranscriptMatch(getClipAnchorTranscriptText(clip));
    if (anchorTokens.length < 2 || words.length === 0) return 0;

    const probe = anchorTokens.slice(0, Math.min(anchorTokens.length, 8));
    const wordTokens = words.map((word) => normalizeTranscriptToken(word.word));
    const minimumMatches = Math.min(probe.length, 4);

    for (let start = 0; start < wordTokens.length; start++) {
      let matched = 0;
      for (let offset = 0; offset < probe.length && start + offset < wordTokens.length; offset++) {
        if (wordTokens[start + offset] !== probe[offset]) break;
        matched++;
      }
      if (matched >= minimumMatches) {
        return words[start].start;
      }
    }

    return 0;
  }

  function trimTranscriptToClipAnchor(
    clip: any,
    words: WordInfo[],
    whisperSegments: WhisperSegment[]
  ): { words: WordInfo[]; whisperSegments: WhisperSegment[]; offset: number } {
    const offset = findTranscriptAnchorOffset(clip, words);
    if (offset <= 0.25) return { words, whisperSegments, offset: 0 };

    const trimmedWords = words
      .filter((word) => word.end > offset)
      .map((word) => ({
        ...word,
        start: Math.max(0, word.start - offset),
        end: Math.max(0, word.end - offset),
      }))
      .filter((word) => word.end > word.start);

    const trimmedSegments = whisperSegments
      .filter((segment) => segment.end > offset)
      .map((segment) => ({
        ...segment,
        start: Math.max(0, segment.start - offset),
        end: Math.max(0, segment.end - offset),
        words: segment.words
          ?.filter((word) => word.end > offset)
          .map((word) => ({
            ...word,
            start: Math.max(0, word.start - offset),
            end: Math.max(0, word.end - offset),
          }))
          .filter((word) => word.end > word.start),
      }))
      .filter((segment) => segment.end > segment.start);

    console.log('[ProjectWorkspaceDialog] Trimmed transcript to clip anchor:', {
      clipId: clip.id,
      offset,
      firstWordBefore: words[0]?.word,
      firstWordAfter: trimmedWords[0]?.word,
      wordsBefore: words.length,
      wordsAfter: trimmedWords.length,
    });

    return { words: trimmedWords, whisperSegments: trimmedSegments, offset };
  }

  const activeTranscriptDataForPlayback = computed(() => {
    const clipId = currentlyPlayingClipId.value || lastPlayedClipId.value || selectedClipId.value;
    const clip = getTimelineClipById(clipId);
    const isSelfContainedClip = Boolean(clip && resolveClipTranscriptionSourcePath(clip));
    if (isSelfContainedClip) {
      return activeClipTranscriptData.value?.clipId === clip.id ? activeClipTranscriptData.value : null;
    }
    return transcriptData.value;
  });

  // Get transcript words for subtitle rendering
  const transcriptWords = computed(() => {
    const words = activeTranscriptDataForPlayback.value?.words || [];
    console.log('[ProjectWorkspaceDialog] transcriptWords:', words.length);
    return words;
  });

  // Get transcript segments (whisper segments) for subtitle rendering
  const transcriptSegments = computed(() => {
    const segments = activeTranscriptDataForPlayback.value?.whisperSegments || [];
    console.log('[ProjectWorkspaceDialog] transcriptSegments:', segments.length);
    return segments;
  });

  function transcriptPlaybackUsesSourceAbsolute(activeData: any): boolean {
    return activeData?.timeBase === 'source-absolute';
  }

  /**
   * For built-clip playback the video is 0-based, but the DB transcript is source-absolute.
   * Remap words/segments to clip-relative times so VideoPlayer can match `currentTime`.
   */
  const videoPlayerTranscriptWords = computed((): WordInfo[] => {
    const activeData = activeTranscriptDataForPlayback.value;
    const words = activeData?.words || [];
    if (activeData === activeClipTranscriptData.value && !transcriptPlaybackUsesSourceAbsolute(activeData))
      return words;
    if (workspaceVideoTimeIsSourceAbsolute.value) return words;
    const clipId = currentlyPlayingClipId.value || lastPlayedClipId.value;
    const clip = getTimelineClipById(clipId);
    if (!clip) return words;
    const win = getClipSourceTimeWindow(clip);
    if (!win) return words;
    const { start: c0, end: c1 } = win;
    const span = c1 - c0;
    return words
      .filter((w) => w.end > c0 && w.start < c1)
      .map((w) => ({
        ...w,
        start: Math.max(0, w.start - c0),
        end: Math.min(span, w.end - c0),
      }));
  });

  const videoPlayerTranscriptSegments = computed((): WhisperSegment[] => {
    const activeData = activeTranscriptDataForPlayback.value;
    const segs = activeData?.whisperSegments || [];
    if (activeData === activeClipTranscriptData.value && !transcriptPlaybackUsesSourceAbsolute(activeData)) return segs;
    if (workspaceVideoTimeIsSourceAbsolute.value) return segs;
    const clipId = currentlyPlayingClipId.value || lastPlayedClipId.value;
    const clip = getTimelineClipById(clipId);
    if (!clip) return segs;
    const win = getClipSourceTimeWindow(clip);
    if (!win) return segs;
    const { start: c0, end: c1 } = win;
    const span = c1 - c0;
    const out: WhisperSegment[] = [];
    for (const seg of segs) {
      if (seg.end <= c0 || seg.start >= c1) continue;
      const ns = Math.max(0, seg.start - c0);
      const ne = Math.min(span, seg.end - c0);
      if (ne <= ns) continue;
      let remappedWords: WordInfo[] | undefined;
      if (seg.words && seg.words.length > 0) {
        remappedWords = seg.words
          .filter((w) => w.end > c0 && w.start < c1)
          .map((w) => ({
            ...w,
            start: Math.max(0, w.start - c0),
            end: Math.min(span, w.end - c0),
          }));
        if (remappedWords.length === 0) remappedWords = undefined;
      }
      out.push({ ...seg, start: ns, end: ne, words: remappedWords });
    }
    return out;
  });

  /** Self-contained built MP4s already include burned-in subtitles — do not overlay editable captions in VideoPlayer. */
  const videoPlayerSubtitleSettings = computed(() => {
    if (workspacePlaybackIsBuiltExport.value) return undefined;
    return activeSubtitleSettings.value;
  });

  const videoPlayerSubtitleInitialPosition = computed(() => {
    if (workspacePlaybackIsBuiltExport.value) return null;
    return activeSubtitlePosition.value;
  });

  const videoPlayerTranscriptWordsForPlayer = computed((): WordInfo[] => {
    if (workspacePlaybackIsBuiltExport.value) return [];
    return videoPlayerTranscriptWords.value;
  });

  const videoPlayerTranscriptSegmentsForPlayer = computed((): WhisperSegment[] => {
    if (workspacePlaybackIsBuiltExport.value) return [];
    const segments = videoPlayerTranscriptSegments.value;
    if (segments.length > 0) return segments;

    const words = videoPlayerTranscriptWords.value;
    if (words.length === 0) return [];

    return [
      {
        id: 0,
        start: words[0].start,
        end: words[words.length - 1].end,
        text: words
          .map((word) => word.word)
          .join(' ')
          .trim(),
        words,
      },
    ];
  });

  const maxSubtitleWordsPerPanelRow = computed(() => {
    const aspectRatioValue = selectedAspectRatio.value.width / selectedAspectRatio.value.height;
    if (aspectRatioValue > 1.5) return 6;
    if (aspectRatioValue > 0.9) return 4;
    return 3;
  });

  /** One panel row per visible subtitle chunk (or one row per segment when there are no word timings). */
  const subtitlePanelRows = computed(() => {
    const clipId = selectedClipId.value || currentlyPlayingClipId.value;
    const clip = timelineClips.value.find((c: any) => c.id === clipId);
    if (!clip) return [];

    const clipSegments = clip.current_version_segments || clip.segments || [];
    if (clipSegments.length === 0) return [];

    const clipStartTime = clipSegments[0].start_time;
    const clipEndTime = clipSegments[clipSegments.length - 1].end_time;

    const allSegments = transcriptSegments.value || [];
    return flattenWhisperSegmentsForClipSubtitlePanel(
      allSegments as WhisperSegment[],
      clipStartTime,
      clipEndTime,
      maxSubtitleWordsPerPanelRow.value
    );
  });

  const subtitlePanelSegmentsForPanel = computed(() => {
    return subtitlePanelRows.value.map((r) => ({
      start: r.start,
      end: r.end,
      text: r.text,
      whisperSegmentIndex: r.whisperSegmentIndex,
      wordIndex: r.wordIndex,
      wordEndIndex: r.wordEndIndex,
      sourceStart: r.sourceStart,
      sourceEnd: r.sourceEnd,
    }));
  });

  const isTranscribed = computed(() => {
    const td = transcriptData.value;
    if (!td) return false;
    // Match Transcript tab / parseTranscriptToWords: word-level-only JSON has no whisper `segments` until synthesized.
    return (td.whisperSegments?.length ?? 0) > 0 || (td.words?.length ?? 0) > 0;
  });
  /** Right-panel tab switch (subtitle/text property panels open from the timeline, not from here). */
  const rightPanelTabOptions = computed<SegmentedOption<'clips' | 'transcript' | 'subtitles' | 'text'>[]>(() => [
    { value: 'clips', label: 'Clips' },
    {
      value: 'transcript',
      label: 'Transcript',
      icon: isTranscribed.value ? CheckCircle2 : undefined,
      title: isTranscribed.value ? 'Transcript ready' : undefined,
    },
  ]);
  const transcriptionConfirmAlreadyTranscribed = computed(() => {
    return pendingSubtitleTranscriptionClipIds.value.length > 0 ? false : isTranscribed.value;
  });
  const pendingSubtitleTranscriptionClipCount = computed(() => pendingSubtitleTranscriptionClipIds.value.length);
  const pendingSubtitleTranscriptionTotalDuration = computed(() => {
    return pendingSubtitleTranscriptionClipIds.value.reduce((total, clipId) => {
      const clip = getTimelineClipById(clipId);
      return total + (clip ? getClipDurationFromTimelineClip(clip) : 0);
    }, 0);
  });

  // Initialize progress socket
  const {
    isConnected: progressConnected,
    progress: backendProgress,
    stage: backendStage,
    message: backendMessage,
    error: backendError,
    setProjectId: setProgressProjectId,
    reset: resetProgress,
  } = useProgressSocket(null);

  // Frontend progress tracking (for chunked detection preparation)
  const frontendProgress = ref(0);
  const frontendStage = ref('');
  const frontendMessage = ref('');
  const frontendError = ref('');

  // Store the cancel function for the current detection
  const cancelDetectionFn = ref<(() => void) | null>(null);

  // Combined progress computed properties
  const clipProgress = computed(() => {
    // If detection is completed, show 100%
    if (frontendStage.value === 'completed' || backendStage.value === 'completed') {
      return 100;
    }

    // If backend has started processing (progress > 0), map it to the 30-100% range
    if (backendProgress.value > 0) {
      return 30 + backendProgress.value * 0.7;
    }

    // Otherwise, show frontend progress mapped to 0-30% range
    // Frontend progress usually goes 0 -> 100 during preparation
    return Math.min(30, frontendProgress.value * 0.3);
  });

  const clipStage = computed(() => {
    // "finalizing" is a frontend-only stage that occurs AFTER backend completes
    // It must take precedence over backend "completed" stage
    if (frontendStage.value === 'finalizing') {
      return 'finalizing';
    }
    // Prefer backend stage if active
    if (backendStage.value && backendStage.value !== 'starting') {
      return backendStage.value;
    }
    return frontendStage.value || backendStage.value;
  });

  const clipMessage = computed(() => {
    // Prefer backend message if active
    if (backendMessage.value) {
      return backendMessage.value;
    }
    return frontendMessage.value;
  });

  const clipError = computed(() => {
    return backendError.value || frontendError.value;
  });

  const {
    videoElement,
    videoSrc,
    currentFilePath,
    videoLoading,
    videoError,
    isPlaying,
    currentTime,
    duration,
    volume,
    isMuted,
    timelineHoverTime,
    timelineHoverPosition,
    togglePlayPause,
    seekTimeline,
    seekToTime,
    onTimelineTrackHover,
    onTimelineZoomChanged,
    updateVolume,
    toggleMute,
    goToBeginning,
    onTimeUpdate,
    onLoadedMetadata,
    onVideoEnded,
    onLoadStart,
    onCanPlay,
    onVideoError,
    loadVideos,
    loadVideoForProject,
    loadVideoFromPath,
    resetVideoState,
    playClipSegments,
    stopSegmentedPlayback,
    isPlayingSegments,
    segmentPlaybackEnded,
    currentVideo,
  } = useVideoPlayer(projectRef);

  const clipDetectionDisabled = computed(() => isShortVideoAutoClipEligible(duration.value));

  // Initialize focal point composable
  const { currentFocalPoint, loadFocalPoints, updateTime, reset: resetFocalPoint } = useVideoFocalPoint();
  const effectiveFocalPoint = computed(() => workspacePlaybackIsBuiltExport.value
    ? { x: 0.5, y: 0.5 }
    : vodFocalPointOverride.value || currentFocalPoint.value);

  function onWorkspaceLoadedMetadata() {
    const video = videoElement.value;
    loadedVideoDimensions.value = video?.videoWidth && video.videoHeight
      ? { width: video.videoWidth, height: video.videoHeight }
      : null;
    onLoadedMetadata();
  }

  // Watch for project changes to load focal points
  watch(
    () => props.project,
    async (newProject) => {
      if (newProject?.id) {
        try {
          const rawVideos = await getRawVideosByProjectId(newProject.id);
          if (rawVideos.length > 0) {
            await loadFocalPoints(rawVideos[0].id);
          }
        } catch (error) {
          console.error('[ProjectWorkspaceDialog] Failed to load focal points:', error);
        }
      } else {
        resetFocalPoint();
      }
    },
    { immediate: true }
  );

  // Watch for time changes to update focal point
  watch(currentTime, (newTime) => {
    updateTime(newTime);
  });

  function close() {
    emit('update:modelValue', false);
  }

  // Toggle fullscreen for video player section
  async function toggleFullscreen() {
    const element = videoPlayerSectionRef.value;
    if (!element) return;

    try {
      if (!document.fullscreenElement) {
        await element.requestFullscreen();
        isFullscreen.value = true;
      } else {
        await document.exitFullscreen();
        isFullscreen.value = false;
      }
    } catch (err) {
      console.error('[ProjectWorkspaceDialog] Fullscreen error:', err);
    }
  }

  // Handle fullscreen change events (e.g., user presses Escape)
  function handleFullscreenChange() {
    isFullscreen.value = !!document.fullscreenElement;
  }

  // Handle keyboard shortcuts for video player
  function handleKeydown(event: KeyboardEvent) {
    // Only handle if dialog is open and not typing in an input
    if (!props.modelValue) return;
    const target = event.target as HTMLElement;
    if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) return;

    // F key for fullscreen
    if (event.key === 'f' || event.key === 'F') {
      event.preventDefault();
      toggleFullscreen();
    }
  }

  function closeProgress() {
    showProgress.value = false;
    resetProgress();
    if (!clipGenerationInProgress.value) {
      setProgressProjectId(null);
    }
  }

  async function onDetectClips() {
    if (!authStore.isAuthenticated) {
      window.dispatchEvent(new CustomEvent('show-auth-modal'));
      return;
    }

    if (clipDetectionDisabled.value) {
      showError(
        'Clip detection unavailable',
        `Videos under ${SHORT_VIDEO_CLIP_THRESHOLD_SECONDS} seconds are already a single clip. Transcribe and build from the Clips tab.`
      );
      return;
    }

    showDetectConfirmDialog.value = true;
  }

  /**
   * Handle add clip request (for non-AI users).
   * Activates the add clip mode on the Timeline so users can manually select a time range.
   */
  function onAddClip() {
    if (timelineRef.value && timelineRef.value.toggleAddClipMode) {
      timelineRef.value.toggleAddClipMode();
    }
  }

  function onTranscribeProject() {
    if (!authStore.isAuthenticated) {
      window.dispatchEvent(new CustomEvent('show-auth-modal'));
      return;
    }
    showTranscribeConfirmDialog.value = true;
  }

  async function onTranscribeConfirmed(organizationId: number | null = null) {
    if (!props.project?.id) return;

    const projectId = props.project.id;
    const subtitleClipIds = [...pendingSubtitleTranscriptionClipIds.value];
    const isSubtitleBatch = subtitleClipIds.length > 0;
    const {
      transcribeProject,
      progress: tProgress,
      cancelTranscription,
    } = useTranscriptionOnly({
      showSuccessToast: !isSubtitleBatch,
      showErrorToast: true,
      showChunkCompletionToast: !isSubtitleBatch,
      showCacheReuseToast: !isSubtitleBatch,
      showAudioChunkingToast: !isSubtitleBatch,
    });

    isTranscribing.value = true;
    transcribeProgressValue.value = 0;
    transcribeStage.value = 'initializing';
    transcribeMessage.value = 'Starting transcription...';

    // Store cancel function
    cancelTranscriptionFn.value = cancelTranscription;

    // Watch transcription progress
    const stopWatch = watch(
      tProgress,
      (p) => {
        if (props.project?.id === projectId) {
          transcribeProgressValue.value = p.progress;
          transcribeStage.value = p.stage;
          transcribeMessage.value = p.message;
        }
      },
      { deep: true }
    );

    try {
      let transcribedCount = 0;
      let alreadyTranscribedCount = 0;

      const clipsToTranscribe = isSubtitleBatch
        ? subtitleClipIds.map((clipId) => getTimelineClipById(clipId)).filter(Boolean)
        : [null];

      for (let index = 0; index < clipsToTranscribe.length; index++) {
        const targetClip = clipsToTranscribe[index];
        const sourceVideoPath = targetClip ? resolveClipTranscriptionSourcePath(targetClip) : null;

        if (isSubtitleBatch) {
          transcribeMessage.value = `Transcribing clip ${index + 1} of ${clipsToTranscribe.length}...`;
        }

        const result = await transcribeProject(projectId, {
          organizationId,
          parentProjectId: props.project.parent_id,
          sourceVideoPath,
          forceRetranscribe: Boolean(targetClip && isAutoOrManualLiveClip(targetClip)),
        });

        if (!result.success) {
          return;
        }

        if (result.alreadyTranscribed) {
          alreadyTranscribedCount++;
        } else {
          transcribedCount++;
        }
      }

      if (transcribedCount > 0 || alreadyTranscribedCount > 0) {
        if (isSubtitleBatch) {
          const readyCount = transcribedCount + alreadyTranscribedCount;
          showSuccess('Transcription Complete', `${readyCount} clip${readyCount !== 1 ? 's' : ''} transcribed.`);
          // Keep POI-targeted clip ids for Edit Subtitles (pending list is cleared in finally).
          subtitleEditorClipIds.value = subtitleClipIds;
          showSubtitleEditorDialog.value = true;
        } else if (alreadyTranscribedCount > 0) {
          showSuccess('Already Transcribed', 'This video already has a transcript.');
        } else {
          showSuccess('Transcription Complete', 'Transcript is ready for viewing.');
        }
        await loadTranscriptData(projectId);
        // Auto-switch to transcript tab after successful transcription
        if (!isSubtitleBatch) {
          rightPanelTab.value = 'transcript';
        }
      }
    } catch (err) {
      console.error('[ProjectWorkspaceDialog] Transcription failed:', err);
    } finally {
      stopWatch();
      isTranscribing.value = false;
      transcribeProgressValue.value = 0;
      transcribeStage.value = '';
      transcribeMessage.value = '';
      cancelTranscriptionFn.value = null;
      pendingSubtitleTranscriptionClipIds.value = [];
    }
  }

  async function onCreateClipFromTranscript(startTime: number, endTime: number, transcriptText: string) {
    if (!props.project?.id) return;

    try {
      const { createManualClip } = await import('@/services/database/manual-clips');

      // Auto-generate clip name from transcript text (first ~50 chars)
      const clipName =
        transcriptText.length > 50 ? transcriptText.substring(0, 50).trim() + '...' : transcriptText.trim();

      await createManualClip(props.project.id, {
        name: clipName || 'Transcript Clip',
        startTime,
        endTime,
        description: `Created from transcript selection: "${transcriptText.substring(0, 200)}"`,
      });

      showSuccess('Clip Created', `Clip "${clipName}" created from transcript selection.`);

      // Refresh clips in the MediaPanel
      onRefreshClipsData();

      // Switch to clips tab to show the new clip
      rightPanelTab.value = 'clips';
    } catch (err) {
      console.error('[ProjectWorkspaceDialog] Failed to create clip from transcript:', err);
      const { error: showErr } = useToast();
      showErr('Clip Creation Failed', 'Failed to create clip from transcript selection.');
    }
  }

  async function onDeleteTimeRange(startTime: number, endTime: number) {
    const id = selectedClipId.value || currentlyPlayingClipId.value;
    if (!id) return showError('Select a clip', 'Choose the clip to edit.');
    try {
      const { removeClipRange } = await import('@/services/database/clip-versions');
      await removeClipRange(id, startTime, endTime);
      onRefreshClipsData();
      showSuccess('Selection removed', 'Saved a new clip version.');
    } catch (error) {
      showError('Could not remove selection', String(error));
    }
  }

  function onSplitAtTime(time: number) {
    console.log('[ProjectWorkspaceDialog] Split at time:', time);
    // In the workspace dialog context, splitting creates a new clip boundary at the given time
    const mins = Math.floor(time / 60);
    const secs = Math.floor(time % 60);
    showSuccess('Split Point', `Split point set at ${mins}:${secs.toString().padStart(2, '0')}.`);
  }

  function onCancelTranscription() {
    if (cancelTranscriptionFn.value) {
      cancelTranscriptionFn.value();
      cancelTranscriptionFn.value = null;
    }
    isTranscribing.value = false;
    transcribeProgressValue.value = 0;
    transcribeStage.value = 'cancelled';
    transcribeMessage.value = 'Transcription cancelled';
    pendingSubtitleTranscriptionClipIds.value = [];
    showSuccess('Transcription Cancelled', 'Transcription was cancelled.');
  }

  function normalizeVideoPathForCompare(path: string): string {
    return path
      .replace(/\\/g, '/')
      .replace(/^file:\/\//, '')
      .toLowerCase();
  }

  function transcriptSourceMatchesClip(sourceVideoPath: string | null, transcriptRawVideoPath: string | null): boolean {
    if (!sourceVideoPath || !transcriptRawVideoPath) return false;
    return normalizeVideoPathForCompare(sourceVideoPath) === normalizeVideoPathForCompare(transcriptRawVideoPath);
  }

  function isAutoOrManualLiveClip(clip: any): boolean {
    const prompt = String(clip?.session_prompt || '').toLowerCase();
    return prompt === 'manual clip creation' || prompt.includes('auto');
  }

  function resolveClipTranscriptionSourcePath(clip: any): string | null {
    if (usesProjectSource(clip, currentVideo.value)) return null;
    const isSelfContainedLiveClip = isAutoOrManualLiveClip(clip);
    const filePath = typeof clip?.file_path === 'string' ? clip.file_path.trim() : '';
    const filename = typeof clip?.filename === 'string' ? clip.filename.trim() : '';
    const clipOwnFile = filePath || filename;
    if (isSelfContainedLiveClip && clipOwnFile) return clipOwnFile;

    const builtFilePath = typeof clip?.built_file_path === 'string' ? clip.built_file_path.trim() : '';
    return builtFilePath || null;
  }

  async function findRawVideoForClipSource(sourceVideoPath: string) {
    const rawVideos = props.project?.id ? await getRawVideosByProjectId(props.project.id) : [];
    const normalizedSource = normalizeVideoPathForCompare(sourceVideoPath);
    return (
      rawVideos.find((video) => normalizeVideoPathForCompare(video.file_path) === normalizedSource) ??
      (await getRawVideoByPath(sourceVideoPath))
    );
  }

  function clipHasEmbeddedSegmentTranscript(clip: any): boolean {
    return (clip?.segments || []).some((segment: any) => {
      return Boolean(segment?.transcript_raw_json) || segment?.has_transcript === true;
    });
  }

  function projectTranscriptOverlapsClip(clip: any): boolean {
    const td = transcriptData.value;
    if (!td || !isTranscribed.value) return false;

    const win = getClipSourceTimeWindow(clip);
    if (!win) return true;

    // Only use timeline overlap for source-absolute clips. For 0-based self-contained
    // files, path matching is the safer signal; otherwise one clip transcript could
    // accidentally make every 0-based clip look covered.
    if (win.start <= 1) return false;

    const overlaps = (start: number, end: number) => end >= win.start - 0.25 && start <= win.end + 0.25;
    return (
      td.words.some((word) => overlaps(word.start, word.end)) ||
      td.whisperSegments.some((segment) => overlaps(segment.start, segment.end))
    );
  }

  function transcriptJsonOverlapsClip(rawJson: string | null | undefined, clip: any): boolean {
    if (!rawJson) return false;

    const win = getClipSourceTimeWindow(clip);
    if (!win || win.start <= 1) return false;

    const overlaps = (start: number, end: number) => end >= win.start - 0.25 && start <= win.end + 0.25;
    const words = parseTranscriptToWords(rawJson);
    if (words.some((word) => overlaps(word.start, word.end))) return true;

    const whisperSegments = parseWhisperSegmentsForWorkspace(rawJson);
    return whisperSegments.some((segment) => overlaps(segment.start, segment.end));
  }

  async function getClipTranscriptStatus(
    clip: any,
    clipIdsWithSegmentTranscripts: Set<string>,
    transcriptSources: Awaited<ReturnType<typeof getTranscriptsWithRawVideosByProjectId>>,
    selectedProjectTranscriptRawVideoPath: string | null
  ): Promise<{ hasTranscript: boolean; reason: string; sourceVideoPath: string | null }> {
    const sourceVideoPath = resolveClipTranscriptionSourcePath(clip);

    if (isAutoOrManualLiveClip(clip) && sourceVideoPath) {
      return { hasTranscript: false, reason: 'live clip requires fresh clip-file transcription', sourceVideoPath };
    }

    if (clipIdsWithSegmentTranscripts.has(clip.id)) {
      return { hasTranscript: true, reason: 'clip_segments.transcript', sourceVideoPath };
    }

    if (clipHasEmbeddedSegmentTranscript(clip)) {
      return { hasTranscript: true, reason: 'loaded segment transcript', sourceVideoPath };
    }

    const matchingSource = transcriptSources.find((source) =>
      transcriptSourceMatchesClip(sourceVideoPath, source.rawVideo.file_path)
    );
    if (matchingSource) {
      return { hasTranscript: true, reason: 'transcript raw video matches clip source', sourceVideoPath };
    }

    const overlappingSource = transcriptSources.find((source) =>
      transcriptJsonOverlapsClip(source.transcript.raw_json, clip)
    );
    if (overlappingSource) {
      return { hasTranscript: true, reason: 'transcript source overlaps clip timeline', sourceVideoPath };
    }

    if (projectTranscriptOverlapsClip(clip)) {
      return { hasTranscript: true, reason: 'project transcript overlaps clip timeline', sourceVideoPath };
    }

    if (isAutoOrManualLiveClip(clip) && isTranscribed.value && !selectedProjectTranscriptRawVideoPath) {
      return { hasTranscript: true, reason: 'auto/manual clip uses loaded project transcript', sourceVideoPath };
    }

    if (!props.project?.id) {
      return { hasTranscript: false, reason: 'no project id', sourceVideoPath };
    }

    if (!sourceVideoPath) {
      return {
        hasTranscript: isTranscribed.value,
        reason: isTranscribed.value ? 'project transcript without clip source' : 'no clip source or project transcript',
        sourceVideoPath,
      };
    }

    const rawVideo = await findRawVideoForClipSource(sourceVideoPath);
    if (!rawVideo) {
      return { hasTranscript: false, reason: 'no raw video row for clip source', sourceVideoPath };
    }

    const transcript = await getTranscriptByRawVideoId(rawVideo.id);
    return {
      hasTranscript: !!transcript,
      reason: transcript ? 'raw video transcript row' : 'raw video row has no transcript',
      sourceVideoPath,
    };
  }

  async function loadTranscriptDataForSelfContainedClip(clip: any): Promise<void> {
    if (!props.project?.id || !clip?.id) {
      activeClipTranscriptData.value = null;
      return;
    }

    const sourceVideoPath = resolveClipTranscriptionSourcePath(clip);
    if (!sourceVideoPath) {
      activeClipTranscriptData.value = null;
      return;
    }

    let transcript: any | null = null;
    let rawVideoPath: string | null = null;

    const transcriptSources = await getTranscriptsWithRawVideosByProjectId(props.project.id);
    const matchingSource = transcriptSources.find((source) =>
      transcriptSourceMatchesClip(sourceVideoPath, source.rawVideo.file_path)
    );

    if (matchingSource) {
      transcript = matchingSource.transcript;
      rawVideoPath = matchingSource.rawVideo.file_path;
    } else {
      const rawVideo = await findRawVideoForClipSource(sourceVideoPath);
      if (rawVideo) {
        transcript = await getTranscriptByRawVideoId(rawVideo.id);
        rawVideoPath = rawVideo.file_path;
      }
    }

    if (
      !transcript?.raw_json &&
      isAutoOrManualLiveClip(clip) &&
      projectTranscriptOverlapsClip(clip) &&
      transcriptData.value?.transcript
    ) {
      activeClipTranscriptData.value = {
        clipId: clip.id,
        transcript: transcriptData.value.transcript,
        segments: [],
        words: transcriptData.value.words,
        whisperSegments: transcriptData.value.whisperSegments,
        timeBase: 'source-absolute',
      };

      console.log('[ProjectWorkspaceDialog] Using source transcript for live clip playback:', {
        clipId: clip.id,
        sourceVideoPath,
        transcriptId: transcriptData.value.transcript.id,
        words: transcriptData.value.words.length,
        segments: transcriptData.value.whisperSegments.length,
        sourceWindow: getClipSourceTimeWindow(clip),
      });
      return;
    }

    if (!transcript?.raw_json) {
      console.warn('[ProjectWorkspaceDialog] No matching transcript for self-contained clip playback:', {
        clipId: clip.id,
        title: clip.title || clip.name,
        sourceVideoPath,
        availableTranscriptPaths: transcriptSources.map((source) => source.rawVideo.file_path),
      });
      activeClipTranscriptData.value = null;
      return;
    }

    const segments = await getTranscriptSegments(transcript.id);
    const words = parseTranscriptToWords(transcript.raw_json);
    const whisperSegments = parseWhisperSegmentsForWorkspace(transcript.raw_json);
    const anchored = trimTranscriptToClipAnchor(clip, words, whisperSegments);

    activeClipTranscriptData.value = {
      clipId: clip.id,
      transcript,
      segments,
      words: anchored.words,
      whisperSegments: anchored.whisperSegments,
      timeBase: 'clip-relative',
    };

    console.log('[ProjectWorkspaceDialog] Loaded clip-specific transcript for playback:', {
      clipId: clip.id,
      title: clip.title || clip.name,
      sourceVideoPath,
      rawVideoPath,
      transcriptId: transcript.id,
      words: anchored.words.length,
      segments: anchored.whisperSegments.length,
      anchorOffset: anchored.offset,
    });
  }

  async function getSelfContainedClipsMissingTranscripts(): Promise<any[]> {
    const selfContainedClips = subtitleTargetClips.value.filter(
      (clip: any) => isAutoOrManualLiveClip(clip) && !!resolveClipTranscriptionSourcePath(clip)
    );
    const clipIdsWithSegmentTranscripts = new Set(
      await getClipIdsWithTranscripts(selfContainedClips.map((clip: any) => clip.id))
    );
    const projectTranscriptRawVideo = transcriptData.value?.transcript?.raw_video_id
      ? await getRawVideo(transcriptData.value.transcript.raw_video_id)
      : null;
    const projectTranscriptRawVideoPath = projectTranscriptRawVideo?.file_path ?? null;
    const transcriptSources = props.project?.id ? await getTranscriptsWithRawVideosByProjectId(props.project.id) : [];
    const missing: any[] = [];
    const debugRows: any[] = [];

    for (const clip of selfContainedClips) {
      const status = await getClipTranscriptStatus(
        clip,
        clipIdsWithSegmentTranscripts,
        transcriptSources,
        projectTranscriptRawVideoPath
      );
      debugRows.push({
        clipId: clip.id,
        title: clip.title || clip.name,
        hasTranscript: status.hasTranscript,
        reason: status.reason,
        sourceVideoPath: status.sourceVideoPath,
        projectTranscriptRawVideoPath,
        segmentCount: getClipTimelineSegments(clip).length,
      });

      if (!status.hasTranscript) {
        missing.push(clip);
      }
    }

    console.table(debugRows);
    console.log('[ProjectWorkspaceDialog] Subtitle transcript scan result:', {
      projectId: props.project?.id,
      targetClipCount: subtitleTargetClips.value.length,
      selfContainedClipCount: selfContainedClips.length,
      missingClipCount: missing.length,
      isTranscribed: isTranscribed.value,
      projectTranscriptId: transcriptData.value?.transcript?.id,
      projectTranscriptRawVideoPath,
      transcriptSourceCount: transcriptSources.length,
      transcriptSourcePaths: transcriptSources.map((source) => source.rawVideo.file_path),
      transcriptWords: transcriptData.value?.words.length ?? 0,
      transcriptSegments: transcriptData.value?.whisperSegments.length ?? 0,
      missingClipIds: missing.map((clip) => clip.id),
    });

    return missing;
  }

  async function onToggleSubtitles() {
    // Check if user is authenticated
    if (!authStore.isAuthenticated) {
      window.dispatchEvent(new CustomEvent('show-auth-modal'));
      return;
    }

    const targetClipId = resolveTargetClipIdForSubtitleEdit();
    if (targetClipId) selectedClipId.value = targetClipId;
    const missingSelfContainedClips = await getSelfContainedClipsMissingTranscripts();
    const hasSelfContainedSubtitleSources = subtitleTargetClips.value.some((clip: any) =>
      Boolean(isAutoOrManualLiveClip(clip) && resolveClipTranscriptionSourcePath(clip))
    );
    const hasTranscript =
      missingSelfContainedClips.length === 0 && (hasSelfContainedSubtitleSources || isTranscribed.value);

    // Check if project has transcript
    if (missingSelfContainedClips.length > 0) {
      pendingSubtitleTranscriptionClipIds.value = missingSelfContainedClips.map((clip: any) => clip.id);
      showTranscribeConfirmDialog.value = true;
    } else if (!hasTranscript) {
      const { info: showInfo } = useToast();
      showInfo('Transcript Required', 'Subtitles require a transcript. Please transcribe your video first.');
      pendingSubtitleTranscriptionClipIds.value = [];
      showTranscribeConfirmDialog.value = true;
    } else {
      // Has transcript - show subtitle editor dialog for all project clips
      pendingSubtitleTranscriptionClipIds.value = [];
      subtitleEditorClipIds.value = [];
      showSubtitleEditorDialog.value = true;
    }
  }

  function resolveClipAtPlayheadForText(): any | null {
    const t = currentTime.value;
    return (
      timelineClips.value.find((clip: any) => {
        const segments = getClipTimelineSegments(clip);
        if (segments.length === 0) return false;
        const startTime = segments[0].start_time;
        const endTime = segments[segments.length - 1].end_time;
        return t >= startTime && t <= endTime;
      }) ?? null
    );
  }

  /**
   * Which clip should receive the timeline "Text" action. Prefer explicit UI focus (card / timeline
   * click) over playhead when playback was stopped — otherwise we fall back to clip[0] and keep
   * editing the wrong clip.
   */
  function resolveTargetClipIdForTextAction(): string | null {
    const focusedId = hoveredClipId.value || hoveredTimelineClipId.value;
    if (focusedId && getTimelineClipById(focusedId)) return focusedId;

    const atPlayhead = resolveClipAtPlayheadForText();
    if (atPlayhead) return atPlayhead.id;

    if (currentlyPlayingClipId.value) return currentlyPlayingClipId.value;
    if (lastPlayedClipId.value) return lastPlayedClipId.value;
    if (timelineClips.value.length > 0) return timelineClips.value[0].id;
    return null;
  }

  /**
   * Subtitle drag/resize can happen after playback is paused/stopped by the UI.
   * Persist edits to the clip whose captions are visible, then fall back to explicit
   * selection/playhead so export reads the same state the workspace preview showed.
   */
  function resolveTargetClipIdForSubtitleEdit(): string | null {
    if (currentlyPlayingClipId.value && getTimelineClipById(currentlyPlayingClipId.value)) {
      return currentlyPlayingClipId.value;
    }
    if (lastPlayedClipId.value && getTimelineClipById(lastPlayedClipId.value)) {
      return lastPlayedClipId.value;
    }
    if (selectedClipId.value && getTimelineClipById(selectedClipId.value)) {
      return selectedClipId.value;
    }

    const atPlayhead = resolveClipAtPlayheadForText();
    if (atPlayhead) return atPlayhead.id;

    return timelineClips.value[0]?.id ?? null;
  }

  function ensureClipTextBoxDraftForClip(clip: any) {
    const dur = getClipDurationFromTimelineClip(clip);
    const parsed = parseClipTextOverlayJson(clip.clip_text_overlay);
    if (parsed) {
      activeClipTextBox.value = parsed;
      return;
    }
    activeClipTextBox.value = createDefaultClipTextBoxState(dur);
    clip.clip_text_overlay = JSON.stringify(activeClipTextBox.value);
    void persistClipTextBoxToDb(clip.id, activeClipTextBox.value);
  }

  async function persistClipTextBoxToDb(clipId: string, state: ClipTextBoxState | null) {
    const c = timelineClips.value.find((x: any) => x.id === clipId);
    if (c) c.clip_text_overlay = state ? JSON.stringify(state) : null;
    try {
      await updateClipTextOverlay(clipId, state);
    } catch (e) {
      console.error('[ProjectWorkspaceDialog] Failed to save clip text box:', e);
    }
  }

  function scheduleClipTextPersist() {
    const clipId = selectedClipId.value;
    if (!clipId || !activeClipTextBox.value) return;
    if (clipTextPersistTimer) clearTimeout(clipTextPersistTimer);
    clipTextPersistTimer = setTimeout(() => {
      clipTextPersistTimer = null;
      void persistClipTextBoxToDb(clipId, activeClipTextBox.value);
    }, 400);
  }

  function onToggleText() {
    if (!authStore.isAuthenticated) {
      window.dispatchEvent(new CustomEvent('show-auth-modal'));
      return;
    }
    if (timelineClips.value.length === 0) return;

    const targetId = resolveTargetClipIdForTextAction();
    if (targetId) selectedClipId.value = targetId;

    const clip = getTimelineClipById(selectedClipId.value);
    if (clip) ensureClipTextBoxDraftForClip(clip);
  }

  function onCloseClipTextPanel() {
    rightPanelTab.value = 'clips';
  }

  async function onClipTextBoxDelete() {
    const clipId = selectedClipId.value;
    if (!clipId) return;
    if (clipTextPersistTimer) {
      clearTimeout(clipTextPersistTimer);
      clipTextPersistTimer = null;
    }
    activeClipTextBox.value = null;
    await persistClipTextBoxToDb(clipId, null);
    rightPanelTab.value = 'clips';
  }

  function onClipTextBoxPanelPatch(patch: Partial<ClipTextBoxState>) {
    if (!activeClipTextBox.value || !selectedClipId.value) return;
    const base = activeClipTextBox.value;
    const stylePatch = patch.style;
    const { style: _drop, ...rest } = patch;
    activeClipTextBox.value = {
      ...base,
      ...rest,
      style: stylePatch ? { ...base.style, ...stylePatch } : base.style,
    };
    const clip = getTimelineClipById(selectedClipId.value);
    if (clip) clip.clip_text_overlay = JSON.stringify(activeClipTextBox.value);
    scheduleClipTextPersist();
  }

  async function onClipTextBoxPositionChange(payload: { x: number; y: number; widthPct: number; fontSize?: number }) {
    const clipId = textBoxContextClipId.value;
    if (!clipId) return;
    const clip = getTimelineClipById(clipId);
    if (!clip) return;
    const base = parseClipTextOverlayJson(clip.clip_text_overlay);
    if (!base) return;
    const next: ClipTextBoxState = {
      ...base,
      positionX: payload.x,
      positionY: payload.y,
      widthPct: payload.widthPct,
      style: payload.fontSize != null ? { ...base.style, fontSize: payload.fontSize } : base.style,
    };
    if (selectedClipId.value === clipId) {
      activeClipTextBox.value = next;
    }
    await persistClipTextBoxToDb(clipId, next);
  }

  function onClipTextBoxSelected() {
    // Match the clip whose overlay is on-screen (not the highlighted list card).
    const ctxId =
      currentlyPlayingClipId.value ||
      lastPlayedClipId.value ||
      selectedClipId.value ||
      resolveTargetClipIdForTextAction();
    if (ctxId) selectedClipId.value = ctxId;
    const clip = getTimelineClipById(selectedClipId.value);
    if (clip) ensureClipTextBoxDraftForClip(clip);
    rightPanelTab.value = 'text';
  }

  watch(rightPanelTab, (tab, prev) => {
    if (prev === 'text' && tab !== 'text') {
      if (clipTextPersistTimer) {
        clearTimeout(clipTextPersistTimer);
        clipTextPersistTimer = null;
      }
      const clipId = selectedClipId.value;
      if (clipId && activeClipTextBox.value) {
        void persistClipTextBoxToDb(clipId, activeClipTextBox.value);
      }
      activeClipTextBox.value = null;
    }
  });

  watch(selectedClipId, (newId, oldId) => {
    if (rightPanelTab.value !== 'text') return;
    if (oldId && activeClipTextBox.value) {
      void persistClipTextBoxToDb(oldId, activeClipTextBox.value);
    }
    if (newId) {
      const clip = getTimelineClipById(newId);
      if (clip) ensureClipTextBoxDraftForClip(clip);
    } else {
      activeClipTextBox.value = null;
    }
  });

  async function onSaveSubtitles(clipIds: string[], presetId: string, applyToAll: boolean) {
    try {
      const defaults = subtitleEditorDefaultSettings.value;
      const activeClipId =
        [selectedClipId.value, currentlyPlayingClipId.value, lastPlayedClipId.value].find(
          (id): id is string => !!id && clipIds.includes(id)
        ) ??
        clipIds[0] ??
        null;

      let mergedSettings: SubtitleSettings | null = null;
      if (defaults && clipIds.length > 0) {
        const { updateClipFullSubtitleSettings, updateClipSubtitlePosition } =
          await import('@/services/database/clips');
        const settings: SubtitleSettings = {
          ...JSON.parse(JSON.stringify(defaults)),
          enabled: true,
          selectedPresetId: presetId || defaults.selectedPresetId || null,
        };
        mergedSettings = settings;
        for (const id of clipIds) {
          await updateClipFullSubtitleSettings(id, settings);
          await updateClipSubtitlePosition(id, 50, settings.positionPercentage ?? 85, settings.maxWidth ?? undefined);
        }
      } else {
        const { updateMultipleClipsSubtitleSettings } = await import('@/services/database/clips');
        await updateMultipleClipsSubtitleSettings(clipIds, true, presetId);
      }

      const clipCount = clipIds.length;
      showSuccess(
        'Subtitles Configured',
        defaults
          ? `Subtitle styling from your creator defaults applied to ${clipCount} clip${clipCount !== 1 ? 's' : ''}.`
          : `Subtitles with ${presetId} style applied to ${clipCount} clip${clipCount !== 1 ? 's' : ''}.`
      );

      await onRefreshClipsData();

      if (activeClipId) {
        const activeClip = getTimelineClipById(activeClipId);
        if (activeClip) {
          activeClip.subtitle_enabled = true;
          activeClip.subtitle_preset_id = presetId;
          if (mergedSettings) {
            activeClip.subtitle_settings =
              typeof activeClip.subtitle_settings === 'string' ? JSON.stringify(mergedSettings) : mergedSettings;
          }

          if (mergedSettings) {
            activeSubtitleSettings.value = mergedSettings;
            activeSubtitleSettingsClipId.value = activeClipId;
          } else {
            loadSubtitleSettingsFromPreset({
              ...activeClip,
              subtitle_enabled: true,
              subtitle_preset_id: presetId,
            });
          }

          const layout = mergePlaybackSubtitleDefaults();
          if (activeSubtitleSettings.value && layout) {
            activeSubtitleSettings.value = applyWorkspaceLayoutToClipPlaybackSettings(
              activeSubtitleSettings.value,
              layout,
              activeClip
            );
          }

          if (currentlyPlayingClipId.value === activeClipId || lastPlayedClipId.value === activeClipId) {
            await loadTranscriptDataForSelfContainedClip(activeClip);
          }
        } else if (mergedSettings) {
          // Clip may only exist in the build/POI flow; still push settings so ManualPOIEditor updates.
          activeSubtitleSettings.value = mergedSettings;
          activeSubtitleSettingsClipId.value = activeClipId;
        }
      }
    } catch (error) {
      console.error('[ProjectWorkspaceDialog] Failed to save subtitles:', error);
      const { error: showError } = useToast();
      showError('Save Failed', 'Failed to save subtitle settings. Please try again.');
    }
  }

  async function onCancelDetection() {
    console.log('[ProjectWorkspaceDialog] Cancelling clip detection...');

    if (cancelDetectionFn.value) {
      cancelDetectionFn.value();
      cancelDetectionFn.value = null;
    }

    // Update UI state
    if (props.project?.id) {
      completeDetection(props.project.id, 'Cancelled by user');
    }

    clipGenerationInProgress.value = false;
    frontendProgress.value = 0;
    frontendStage.value = 'cancelled';
    frontendMessage.value = 'Detection cancelled';

    // Update window close warning
    setClipGenerationInProgress(hasAnyActiveDetection.value);

    // Also update backend state
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      await invoke('set_clip_generation_in_progress', { inProgress: hasAnyActiveDetection.value });
    } catch (error) {
      console.error('[ProjectWorkspaceDialog] Failed to update backend clip generation state:', error);
    }

    // Show toast - the cancel function handles server-side refund
    const toastComposable = await import('@/composables/useToast');
    const { success: showSuccessToast } = toastComposable.useToast();
    showSuccessToast('Detection Cancelled', 'Clip detection was cancelled. Any charged credits have been refunded.');
  }

  async function onDetectClipsConfirmed(
    _promptId: string,
    promptContent: string,
    organizationId: number | null = null,
    startTime: number = 0,
    endTime: number = 0,
    subtitleSettings: { enabled: boolean; presetId: string } | null = null,
    enhanced: boolean = false,
    creatorSkillEnabled: boolean = false
  ) {
    console.log('[ProjectWorkspaceDialog] === DETECT CLIPS CONFIRMED ===');
    console.log('[ProjectWorkspaceDialog] _promptId:', _promptId);
    console.log('[ProjectWorkspaceDialog] promptContent length:', promptContent?.length);
    console.log('[ProjectWorkspaceDialog] organizationId:', organizationId);
    console.log('[ProjectWorkspaceDialog] arguments count:', arguments.length);

    if (!props.project) {
      console.error('[ProjectWorkspaceDialog] No project available');
      return;
    }

    const projectId = props.project.id;

    try {
      // Initialize progress tracking (both local and global)
      clipGenerationInProgress.value = true;
      showProgress.value = false; // Show progress in the clips panel, not modal
      resetProgress();
      frontendProgress.value = 0;
      frontendStage.value = '';
      frontendMessage.value = '';
      frontendError.value = '';
      setProgressProjectId(projectId.toString());

      // Start global tracking for this project
      startDetection(projectId);

      // Notify window close handlers that clip generation is starting
      setClipGenerationInProgress(true);

      // Also set backend state for window close handling
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        await invoke('set_clip_generation_in_progress', { inProgress: true });
      } catch (error) {
        console.error('[ProjectWorkspaceDialog] Failed to set backend clip generation state:', error);
      }

      console.log('[ProjectWorkspaceDialog] Starting clip detection with chunking support');

      // Use the new chunked detection system
      const { useChunkedClipDetection } = await import('@/composables/useChunkedClipDetection');
      const { detectClipsWithChunking, cancelDetection, progress: chunkedProgress } = useChunkedClipDetection();

      // Store the cancel function so we can call it from onCancelDetection
      cancelDetectionFn.value = cancelDetection;

      // Watch chunked detection progress and update global state
      // Only update local refs if this is still the active project being viewed
      const stopProgressWatch = watch(
        chunkedProgress,
        (newProgress) => {
          // Always update global tracking (this persists across navigation)
          updateProgress(
            projectId,
            newProgress.progress,
            newProgress.stage,
            newProgress.message,
            newProgress.error || ''
          );

          // Only update local UI refs if the user is still viewing THIS project
          // This prevents other project's progress from overwriting the current view
          if (props.project?.id === projectId) {
            frontendProgress.value = newProgress.progress;
            frontendStage.value = newProgress.stage;
            frontendMessage.value = newProgress.message;

            if (newProgress.error) {
              frontendError.value = newProgress.error;
            }
          }
        },
        { immediate: true }
      );

      try {
        // Perform clip detection
        const result = await detectClipsWithChunking(projectId, promptContent, {
          chunkDurationMinutes: 15,
          overlapSeconds: 30,
          forceReprocess: false,
          organizationId: organizationId,
          startTime,
          endTime,
          subtitleSettings,
          enhanced,
          creatorSkillEnabled,
          streamerMetadata: {
            display_name: props.project?.name,
            platform: props.project?.platform,
            creator_profile_id: props.project?.creator_profile_id,
          },
        });

        if (result.success) {
          console.log('[ProjectWorkspaceDialog] Clip detection successful');
          if (creatorSkillEnabled && result.sessionId) {
            try {
              const { confirmCreatorSkillEdits } = await import('@/services/creatorSkillApproval');
              await confirmCreatorSkillEdits([result.sessionId], props.project?.parent_id, error => showError('Clippster Skill edit failed', error instanceof Error ? error.message : String(error)));
            } catch (error) {
              showError('Could not confirm Clippster Skill cost', error instanceof Error ? error.message : String(error));
            }
          }

          // Show finalizing state while we prepare thumbnails
          if (props.project?.id === projectId) {
            frontendProgress.value = 100;
            frontendStage.value = 'finalizing';
            frontendMessage.value = 'Generating thumbnails...';
            console.log('[ProjectWorkspaceDialog] Set stage to finalizing, clipStage is now:', clipStage.value);
          }

          // Wait for Vue to process the stage update before loading clips
          await nextTick();
          console.log('[ProjectWorkspaceDialog] After nextTick, clipStage:', clipStage.value);

          // Load clips with thumbnails BEFORE clearing the progress state
          // This ensures thumbnails are ready when the clips UI appears
          try {
            // Refresh clips data in MediaPanel
            if (mediaPanelRef.value) {
              console.log('[ProjectWorkspaceDialog] Starting refreshClips...');
              await mediaPanelRef.value.refreshClips();
              console.log('[ProjectWorkspaceDialog] Clips refreshed, starting thumbnail generation...');
              // Pre-load thumbnails (this now generates any missing ones too)
              await mediaPanelRef.value.refreshThumbnails?.();
              console.log('[ProjectWorkspaceDialog] Thumbnails loaded');
            }

            // Also refresh timeline clips
            await loadTimelineClips(projectId);

            // Reload transcript data for timeline tooltips
            if (timelineRef.value && timelineRef.value.loadTranscriptData) {
              await timelineRef.value.loadTranscriptData(projectId);
            }

            // Emit refresh events for other components
            const refreshEvent = new CustomEvent('refresh-clips', {
              detail: { projectId },
            });
            document.dispatchEvent(refreshEvent);

            const projectsRefreshEvent = new CustomEvent('refresh-clips-projects', {
              detail: { projectId },
            });
            document.dispatchEvent(projectsRefreshEvent);
          } catch (refreshError) {
            console.error('[ProjectWorkspaceDialog] Error refreshing clips after detection:', refreshError);
          }

          // Wait for Vue to fully process all reactive updates
          await nextTick();

          // Mark detection as complete in global tracking
          completeDetection(projectId);

          // NOW clear the progress state - clips and thumbnails are ready
          if (props.project?.id === projectId) {
            clipGenerationInProgress.value = false;
            frontendProgress.value = 100;
            frontendStage.value = 'completed';
            frontendMessage.value = 'Clip detection completed!';
          }

          // Update window close warning
          setClipGenerationInProgress(hasAnyActiveDetection.value);

          try {
            const { invoke } = await import('@tauri-apps/api/core');
            await invoke('set_clip_generation_in_progress', { inProgress: hasAnyActiveDetection.value });
          } catch (backendError) {
            console.error('[ProjectWorkspaceDialog] Failed to update backend state:', backendError);
          }

          return;
        }

        // Handle cancellation - don't show error
        if (result.cancelled) {
          console.log('[ProjectWorkspaceDialog] Detection was cancelled');
          completeDetection(projectId, 'Cancelled by user');
          return;
        }

        // If enhanced detection failed, the error handling below will catch it
      } finally {
        stopProgressWatch();
        cancelDetectionFn.value = null;
      }
    } catch (error) {
      console.error('[ProjectWorkspaceDialog] Enhanced detection failed:', error);

      // Show error toast to user
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      const isNetworkError =
        errorMessage.includes('TLS') || errorMessage.includes('network') || errorMessage.includes('fetch');

      if (isNetworkError) {
        showError(
          'Network Error',
          'AI service temporarily unavailable. No credits were charged. Please try again in a few moments.',
          8000
        );
      } else if (errorMessage.includes('Server error: 500')) {
        showError('Service Error', 'AI processing failed. No credits were charged. Please try again.', 8000);
      } else {
        showError('Clip Detection Failed', `${errorMessage}. No credits were charged.`, 8000);
      }

      // Mark detection as failed in global tracking
      completeDetection(projectId, errorMessage);

      // Update progress UI to show error only if still viewing this project
      if (props.project?.id === projectId) {
        frontendError.value = errorMessage;
        frontendStage.value = 'error';
      }

      // Keep progress dialog open to show the error
    } finally {
      // Only clear progress state for error cases (success case handles its own cleanup)
      // Check if we're in an error state before clearing
      if (frontendError.value || frontendStage.value === 'error') {
        setTimeout(async () => {
          // Only update local state if still viewing this project
          if (props.project?.id === projectId) {
            clipGenerationInProgress.value = false;
          }

          // Update window close warning based on global tracking
          setClipGenerationInProgress(hasAnyActiveDetection.value);

          // Also update backend state
          try {
            const { invoke } = await import('@tauri-apps/api/core');
            await invoke('set_clip_generation_in_progress', { inProgress: hasAnyActiveDetection.value });
          } catch (error) {
            console.error('[ProjectWorkspaceDialog] Failed to update backend clip generation state:', error);
          }
        }, 2000); // Longer delay for errors so user can see the error message
      }
    }
  }

  function onTimelineMouseLeave() {
    timelineHoverTime.value = null;
  }

  function handleTimelineZoomChanged(zoomLevel: number) {
    onTimelineZoomChanged(zoomLevel);
  }

  // Handle segment updates from Timeline
  function onSegmentUpdated(_clipId: string, _segmentIndex: number, _newStartTime: number, _newEndTime: number) {
    // Refresh the MediaPanel data to get the updated segment positions
    if (props.project) {
      // Use both methods to ensure refresh happens reliably
      setTimeout(async () => {
        // Method 1: Direct refresh if MediaPanel ref is available
        if (mediaPanelRef.value) {
          mediaPanelRef.value.refreshClips();
        }

        // Method 2: Event-based refresh as fallback
        const refreshEvent = new CustomEvent('refresh-clips', {
          detail: { projectId: props.project!.id },
        });
        document.dispatchEvent(refreshEvent);

        // Also refresh timeline clips to ensure consistency
        await loadTimelineClips(props.project!.id);
      }, 100);
    }
  }

  // Handle general clips data refresh request from Timeline
  function onRefreshClipsData() {
    if (props.project) {
      setTimeout(async () => {
        // Method 1: Direct refresh if MediaPanel ref is available
        if (mediaPanelRef.value) {
          mediaPanelRef.value.refreshClips();
        }

        // Method 2: Event-based refresh as fallback
        const refreshEvent = new CustomEvent('refresh-clips', {
          detail: { projectId: props.project!.id },
        });
        document.dispatchEvent(refreshEvent);

        // Also refresh timeline clips
        await loadTimelineClips(props.project!.id);
      }, 100);
    }
  }

  // Helper to scroll timeline to a specific clip
  function scrollToClipInTimeline(clipId: string) {
    timelineRef.value?.scrollTimelineClipIntoView(clipId);
  }

  // Clip hover event handlers
  async function onClipHover(clipId: string | null) {
    if (clipId == null) {
      hoveredClipId.value = null;
      if (selectedClipId.value) timelineRef.value?.revealClip(selectedClipId.value);
      else timelineRef.value?.hideAllClips();
      return;
    }
    // If a clip is currently playing and user selects a different clip, stop playback
    if (currentlyPlayingClipId.value && currentlyPlayingClipId.value !== clipId) {
      stopSegmentedPlayback();
      currentlyPlayingClipId.value = null;
    }

    // Clear both states first to ensure no duplicates
    hoveredClipId.value = null;
    hoveredTimelineClipId.value = null;

    // Then set the new state
    hoveredClipId.value = clipId;
    const clip = getTimelineClipById(clipId);
    if (clip && usesProjectSource(clip, currentVideo.value)) {
      if (!sameMediaPath(currentFilePath.value, currentVideo.value?.file_path)) {
        await loadVideoForProject();
        await nextTick();
        if (hoveredClipId.value !== clipId) return;
      }
      workspaceVideoTimeIsSourceAbsolute.value = true;
      workspacePlaybackIsBuiltExport.value = false;
      if (currentlyPlayingClipId.value !== clipId && clip.segments?.length) {
        currentTime.value = clip.segments[0].start_time;
        if (videoElement.value) videoElement.value.currentTime = currentTime.value;
      }
    }

    // Reveal the clip in the timeline (makes it visible if hidden)
    if (timelineRef.value) {
      timelineRef.value.revealClip(clipId);
    }

    // Scroll to the clip after DOM updates (wait for clip to be rendered)
    nextTick(() => {
      scrollToClipInTimeline(clipId);
    });
  }

  // Timeline clip hover/click event handler
  function onTimelineClipHover(clipId: string) {
    // If a clip is currently playing and user selects a different clip, stop playback
    if (currentlyPlayingClipId.value && currentlyPlayingClipId.value !== clipId) {
      stopSegmentedPlayback();
      currentlyPlayingClipId.value = null;
    }

    // Clear both states first to ensure no duplicates
    hoveredClipId.value = null;
    hoveredTimelineClipId.value = null;

    // Then set the new state
    hoveredTimelineClipId.value = clipId;
  }

  // Timeline segment click event handler
  function onTimelineSegmentClick(clipId: string, segmentIndex: number) {
    selectedClipId.value = clipId;
    const segment = getTimelineClipById(clipId)?.segments?.[segmentIndex];
    if (segment) onSeekVideo(segment.start_time);
  }

  // Scroll event handlers
  function onScrollToTimeline() {
    // Scroll timeline into view if it's not visible
    if (timelineRef.value) {
      const timelineElement = (timelineRef.value as any).$el as HTMLElement;
      if (timelineElement) {
        timelineElement.scrollIntoView({
          behavior: 'smooth',
          block: 'nearest',
        });
      }
    }
  }

  function onScrollToMediaPanel(clipId: string) {
    // Scroll to the specific clip
    if (clipId && mediaPanelRef.value) {
      mediaPanelRef.value.scrollClipIntoView(clipId);
    } else {
      console.log('[ProjectWorkspaceDialog] Cannot scroll - missing clipId or ref');
    }
  }

  // Delete clip handlers
  function onDeleteClip(clipId: string) {
    clipToDelete.value = clipId;
    showDeleteDialog.value = true;
  }

  function handleDeleteDialogClose() {
    showDeleteDialog.value = false;
    clipToDelete.value = null;
  }

  async function deleteClipConfirmed() {
    if (!clipToDelete.value) return;

    try {
      await deleteClip(clipToDelete.value);

      // Refresh clips and timeline
      if (props.project) {
        // Refresh clips panel
        setTimeout(() => {
          const refreshEvent = new CustomEvent('refresh-clips', {
            detail: { projectId: props.project!.id },
          });
          document.dispatchEvent(refreshEvent);
        }, 100);

        // Refresh timeline clips
        await loadTimelineClips(props.project.id);
      }

      // Show success message
      const { success } = useToast();
      success('Clip Deleted', 'The clip has been permanently deleted.');

      // Emit refresh event to update Projects page
      setTimeout(() => {
        const refreshEvent = new CustomEvent('refresh-clips-projects', {
          detail: { projectId: props.project!.id },
        });
        document.dispatchEvent(refreshEvent);
      }, 100);
    } catch (error) {
      console.error('[ProjectWorkspaceDialog] Failed to delete clip:', error);

      // Show error message
      const { error: showError } = useToast();
      showError('Delete Failed', 'Failed to delete the clip. Please try again.');
    } finally {
      handleDeleteDialogClose();
    }
  }

  // Transform ClipWithVersion to Timeline's Clip format
  function transformClipsForTimeline(clipsWithVersion: ClipWithVersion[]): any[] {
    return clipsWithVersion
      .map((clip) => {
        let version = clip.current_version;

        // If version is missing but we have repaired data in the clip object, use that
        if (!version && clip.current_version_name) {
          version = {
            id: clip.current_version_id,
            name: clip.current_version_name,
            description: clip.current_version_description || null,
            start_time: clip.current_version_start_time ?? clip.start_time ?? 0,
            end_time: clip.current_version_end_time ?? clip.end_time ?? 10,
            virality_score: clip.current_version_virality_score || null,
            detection_reason: clip.current_version_detection_reason || null,
          } as any;
        }

        if (!version) {
          console.warn('[ProjectWorkspaceDialog] Clip missing current version:', clip.id);
          return null;
        }

        const loadedDuration = sameMediaPath(currentFilePath.value, currentVideo.value?.file_path) || sameMediaPath(currentFilePath.value, clip.file_path)
          ? duration.value : undefined;
        const segments = workspaceClipSegments(clip, currentVideo.value, loadedDuration).map((segment) => ({
          ...segment,
          transcript: segment.transcript || version.description || 'No transcript available',
          has_transcript: Boolean(segment.transcript?.trim()),
        }));
        const clipType = segments.length > 1 ? 'spliced' : 'continuous';
        const timelineTotalDuration = segments.reduce((sum, segment) => sum + segment.duration, 0);

        // Transform to Timeline's Clip interface
        // IMPORTANT: Include current_version_virality_score and session_prompt to match ClipsTab sorting
        return {
          id: clip.id,
          project_id: clip.project_id,
          title: version.name || clip.name || 'Untitled Clip',
          filename: clip.file_path || 'clip.mp4',
          file_path: clip.file_path || null,
          built_file_path: clip.built_file_path || null,
          current_version_id: clip.current_version_id,
          current_version_start_time: version.start_time,
          current_version_end_time: version.end_time,
          type: clipType,
          segments: segments,
          total_duration: timelineTotalDuration,
          combined_transcript: version.description || 'No transcript available',
          virality_score: clip.current_version_virality_score || version.virality_score || 0,
          current_version_virality_score: clip.current_version_virality_score || version.virality_score || 0,
          reason: version.detection_reason || 'AI detected clip-worthy moment',
          socialMediaPost: `${version.name || 'Clip'} - ${version.description || 'Interesting moment'}`,
          run_number: clip.run_number,
          run_color: clip.session_run_color,
          detection_session_id: clip.detection_session_id ?? null,
          session_created_at: clip.session_created_at ?? null,
          session_run_color: clip.session_run_color ?? null,
          session_prompt: clip.session_prompt, // Include for sorting (manual clips detection)
          subtitle_enabled: clip.subtitle_enabled,
          subtitle_preset_id: clip.subtitle_preset_id,
          subtitle_position_x: clip.subtitle_position_x ?? null,
          subtitle_position_y: clip.subtitle_position_y ?? null,
          subtitle_position_width: clip.subtitle_position_width ?? null,
          subtitle_settings: clip.subtitle_settings ?? null,
          clip_text_overlay: clip.clip_text_overlay ?? null,
        };
      })
      .filter(Boolean); // Remove any null entries
  }

  // Auto-repair clips missing current_version by creating a version from clip data
  async function repairClipsMissingVersion(clips: any[]): Promise<void> {
    for (const clip of clips) {
      // Skip if already has a version
      if (clip.current_version_id && clip.current_version_name) {
        continue;
      }

      // Check if clip has basic data we can use to create a version
      const clipName = clip.name || 'Untitled Clip';
      const startTime = clip.start_time ?? 0;
      const endTime = clip.end_time ?? (clip.duration ? startTime + clip.duration : startTime + 10);

      console.log(`[ProjectWorkspaceDialog] Auto-repairing clip missing version: ${clip.id}`);

      try {
        // Get or create a manual session for this clip's project (needed for FK constraint)
        const sessionId = clip.detection_session_id || (await getOrCreateManualSession(clip.project_id));

        // Create a version for this orphaned clip
        const versionId = await createClipVersion(
          clip.id,
          sessionId,
          1,
          {
            name: clipName,
            description: clip.description || undefined,
            startTime,
            endTime,
            viralityScore: clip.virality_score || undefined,
            detectionReason: 'Auto-repaired: clip was missing version record',
          },
          'detected',
          'Auto-created version for legacy clip'
        );

        // Update the clip to point to this version
        await updateClip(clip.id, { current_version_id: versionId });

        // Update the in-memory clip data so transform works
        clip.current_version_id = versionId;
        clip.current_version_name = clipName;
        clip.current_version_start_time = startTime;
        clip.current_version_end_time = endTime;

        console.log(`[ProjectWorkspaceDialog] Repaired clip ${clip.id} with version ${versionId}`);
      } catch (err) {
        console.error(`[ProjectWorkspaceDialog] Failed to repair clip ${clip.id}:`, err);
      }
    }
  }

  // Load clips for timeline
  async function loadTimelineClips(projectId: string) {
    if (!projectId) {
      timelineClips.value = [];
      allProjectClips.value = [];
      return;
    }

    try {
      let clipsWithVersion = await getClipsWithVersionsByProjectId(projectId);

      if (clipsWithVersion.length === 0 && isShortVideoAutoClipEligible(duration.value)) {
        const rawVideos = await getRawVideosByProjectId(projectId);
        if (rawVideos.length === 1) {
          const baseName = rawVideos[0].original_filename?.replace(/\.[^/.]+$/, '') || props.project?.name || 'Clip';
          const createdId = await ensureShortVideoAutoClip(projectId, duration.value, {
            clipName: baseName,
          });
          if (createdId) {
            clipsWithVersion = await getClipsWithVersionsByProjectId(projectId);
            await mediaPanelRef.value?.refreshClips();
          }
        }
      }

      // Auto-repair any clips missing versions
      await repairClipsMissingVersion(clipsWithVersion);

      const transformed = transformClipsForTimeline(clipsWithVersion);
      sourceTimelineClips.value = clipsWithVersion;
      timelineClips.value = transformed;
      allProjectClips.value = transformed;
    } catch (error) {
      timelineClips.value = [];
      allProjectClips.value = [];
    }
  }

  function onVideoElementReady(element: HTMLVideoElement) {
    videoElement.value = element;
  }

  // Metadata arrives after clip rows. Re-project from the saved source ranges so
  // an extracted file never keeps a provisional segment longer than its duration.
  watch([duration, currentFilePath], () => {
    const clips = sourceTimelineClips.value.filter(clip => clip.project_id === props.project?.id);
    if (!clips.length || workspacePlaybackIsBuiltExport.value) return;
    const transformed = transformClipsForTimeline(clips);
    timelineClips.value = transformed;
    allProjectClips.value = transformed;
  });

  // Helper to measure watermark dimensions from file path
  async function measureWatermarkDimensions(
    filePath: string
  ): Promise<{ width: number | null; height: number | null }> {
    try {
      const dataUrl = await invoke<string>('read_file_as_data_url', { filePath });
      return new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
          resolve({ width: img.naturalWidth, height: img.naturalHeight });
        };
        img.onerror = () => {
          resolve({ width: null, height: null });
        };
        img.src = dataUrl;
      });
    } catch {
      return { width: null, height: null };
    }
  }

  // Handle watermark settings change
  async function onWatermarkSettingsChanged(settings: WatermarkSettings) {
    watermarkSettings.value = settings;

    // Load watermark data if we have a watermark ID
    if (settings.watermarkId && settings.enabled) {
      await loadWatermarkDataById(settings.watermarkId);
    } else {
      currentWatermarkData.value = null;
    }
  }

  // Load watermark data by ID (used for initial load and when aspect ratio changes)
  async function loadWatermarkDataById(watermarkId: string | null) {
    console.log('[ProjectWorkspaceDialog] loadWatermarkDataById called with:', watermarkId);
    if (!watermarkId) {
      currentWatermarkData.value = null;
      return;
    }

    try {
      // Check if this is an organization asset (ID format: org-asset-{serverId})
      if (watermarkId.startsWith('org-asset-')) {
        const serverId = parseInt(watermarkId.replace('org-asset-', ''), 10);
        console.log('[ProjectWorkspaceDialog] Loading org watermark with serverId:', serverId);
        if (!isNaN(serverId)) {
          // First try to load from local cache
          const localWatermark = await getWatermarkByServerId(serverId);
          if (localWatermark) {
            console.log('[ProjectWorkspaceDialog] Found cached org watermark:', localWatermark.name);
            const dataUrl = await invoke<string>('read_file_as_data_url', {
              filePath: localWatermark.file_path,
            });
            const measured =
              !localWatermark.width || !localWatermark.height
                ? await measureWatermarkDimensions(localWatermark.file_path)
                : { width: localWatermark.width, height: localWatermark.height };
            currentWatermarkData.value = {
              dataUrl,
              width: measured.width || localWatermark.width || undefined,
              height: measured.height || localWatermark.height || undefined,
            };
            console.log('[ProjectWorkspaceDialog] Org watermark loaded from cache');
            return;
          }

          // Not cached locally - download through Tauri (bypasses CORS)
          console.log('[ProjectWorkspaceDialog] Org watermark not cached, downloading from server...');
          try {
            const serverResponse = await getUserOrganizationAssets();
            if (serverResponse.success && serverResponse.assets) {
              const serverAsset = serverResponse.assets.find((a) => a.id === serverId && a.asset_type === 'watermark');
              if (serverAsset && serverAsset.url) {
                console.log('[ProjectWorkspaceDialog] Downloading org watermark:', serverAsset.name);
                // Download and cache the asset locally (bypasses CORS)
                const downloadResult = await ensureAssetDownloaded(serverAsset);
                if (downloadResult.success && downloadResult.filePath) {
                  console.log('[ProjectWorkspaceDialog] Org watermark downloaded to:', downloadResult.filePath);
                  const dataUrl = await invoke<string>('read_file_as_data_url', {
                    filePath: downloadResult.filePath,
                  });
                  const dimensions = await measureWatermarkDimensions(downloadResult.filePath);
                  currentWatermarkData.value = {
                    dataUrl,
                    width: dimensions?.width || serverAsset.width || undefined,
                    height: dimensions?.height || serverAsset.height || undefined,
                  };
                  console.log('[ProjectWorkspaceDialog] Org watermark loaded from download:', {
                    width: dimensions?.width,
                    height: dimensions?.height,
                  });
                  return;
                } else {
                  console.error('[ProjectWorkspaceDialog] Failed to download org watermark:', downloadResult.error);
                }
              } else {
                console.log('[ProjectWorkspaceDialog] Server asset not found for serverId:', serverId);
              }
            }
          } catch (fetchError) {
            console.error('[ProjectWorkspaceDialog] Failed to fetch org assets:', fetchError);
          }
        }
        currentWatermarkData.value = null;
        return;
      }

      // Regular watermark lookup by ID
      const watermark = await getWatermarkImage(watermarkId);
      console.log(
        '[ProjectWorkspaceDialog] getWatermarkImage result:',
        watermark ? { id: watermark.id, name: watermark.name, file_path: watermark.file_path } : null
      );

      if (watermark) {
        // Load the image as data URL
        const dataUrl = await invoke<string>('read_file_as_data_url', {
          filePath: watermark.file_path,
        });
        console.log('[ProjectWorkspaceDialog] Loaded watermark as data URL, length:', dataUrl?.length);

        // If width/height missing in DB, measure from the actual file so full-frame detection works
        const measured =
          !watermark.width || !watermark.height
            ? await measureWatermarkDimensions(watermark.file_path)
            : { width: watermark.width, height: watermark.height };

        currentWatermarkData.value = {
          dataUrl,
          width: measured.width || watermark.width || undefined,
          height: measured.height || watermark.height || undefined,
        };
        console.log('[ProjectWorkspaceDialog] Watermark data loaded:', {
          width: currentWatermarkData.value.width,
          height: currentWatermarkData.value.height,
        });
      } else {
        console.log('[ProjectWorkspaceDialog] No watermark found in database for ID:', watermarkId);
        currentWatermarkData.value = null;
      }
    } catch (error) {
      console.error('[ProjectWorkspaceDialog] Failed to load watermark:', error);
      currentWatermarkData.value = null;
    }
  }

  // Handle watermark ID change (when aspect ratio changes and per-ratio settings specify a different watermark)
  async function onWatermarkIdChange(watermarkId: string | null) {
    if (watermarkId && watermarkSettings.value?.enabled) {
      console.log('[ProjectWorkspaceDialog] Loading different watermark for aspect ratio:', watermarkId);
      await loadWatermarkDataById(watermarkId);
    }
  }

  // Handle subtitle selected (when user clicks subtitle box)
  function onSubtitleSelected() {
    // Find which clip contains the current playback time
    const currentClip = timelineClips.value.find((clip: any) => {
      const segments = clip.current_version_segments || clip.segments || [];
      if (segments.length === 0) return false;
      const startTime = segments[0].start_time;
      const endTime = segments[segments.length - 1].end_time;
      return currentTime.value >= startTime && currentTime.value <= endTime;
    });

    // Set selectedClipId to the clip at current time (or first clip if none found)
    if (currentClip) {
      selectedClipId.value = currentClip.id;
    } else if (currentlyPlayingClipId.value) {
      selectedClipId.value = currentlyPlayingClipId.value;
    } else if (timelineClips.value.length > 0) {
      selectedClipId.value = timelineClips.value[0].id;
    }
    rightPanelTab.value = 'subtitles';
  }

  // Handle subtitle font size change (when user drags a corner handle)
  async function onSubtitleFontSizeChange(fontSize: number) {
    if (!activeSubtitleSettings.value) return;

    const targetClipId = resolveTargetClipIdForSubtitleEdit();
    if (!targetClipId) return;
    activeSubtitleSettingsClipId.value = targetClipId;

    const currentClip = getTimelineClipById(targetClipId);
    const ratio = previewAspectRatio.value;
    const prev = activeSubtitleSettings.value as SubtitleSettings;
    const existingPr = (prev.perRatioConfigs?.[ratio] ?? {}) as Partial<SubtitleOverride>;
    const positionX = currentClip?.subtitle_position_x ?? existingPr.position?.x ?? 50;
    const positionY = currentClip?.subtitle_position_y ?? existingPr.position?.y ?? prev.positionPercentage ?? 85;
    const width = currentClip?.subtitle_position_width ?? existingPr.maxWidth ?? prev.maxWidth ?? null;
    const { perRatioConfigs: _perRatioConfigs, ...settingsForRatio } = { ...prev, fontSize };

    activeSubtitleSettings.value = {
      ...prev,
      fontSize,
      positionPercentage: positionY,
      maxWidth: width ?? prev.maxWidth,
      perRatioConfigs: {
        ...(prev.perRatioConfigs ?? {}),
        [ratio]: {
          ...existingPr,
          ...settingsForRatio,
          position: { x: positionX, y: positionY },
          positionPercentage: positionY,
          maxWidth: width ?? existingPr.maxWidth ?? prev.maxWidth,
        },
      },
    };

    try {
      await updateClipFullSubtitleSettings(targetClipId, activeSubtitleSettings.value);

      if (currentClip) {
        currentClip.subtitle_position_x = positionX;
        currentClip.subtitle_position_y = positionY;
        currentClip.subtitle_position_width = width;
        await updateClipSubtitlePosition(targetClipId, positionX, positionY, width ?? undefined);
      }

      console.log('[ProjectWorkspaceDialog] Saved subtitle font size change for clip:', targetClipId);
    } catch (error) {
      console.error('[ProjectWorkspaceDialog] Failed to save subtitle font size:', error);
    }
  }

  // Handle subtitle settings update from the properties panel
  async function onSubtitleSettingsUpdate(patch: Partial<typeof activeSubtitleSettings.value>) {
    console.log('[ProjectWorkspaceDialog] onSubtitleSettingsUpdate called with patch:', patch);
    console.log('[ProjectWorkspaceDialog] currentlyPlayingClipId.value:', currentlyPlayingClipId.value);
    console.log('[ProjectWorkspaceDialog] activeSubtitleSettings.value:', activeSubtitleSettings.value);

    if (activeSubtitleSettings.value) {
      // Merge the patch with current settings
      let updatedSettings = { ...activeSubtitleSettings.value, ...patch } as SubtitleSettings;

      // Try to sync the current dragged position from subtitle_position columns
      const targetClipId = resolveTargetClipIdForSubtitleEdit();
      const currentClip = targetClipId ? getTimelineClipById(targetClipId) : null;
      if (targetClipId) activeSubtitleSettingsClipId.value = targetClipId;
      const ratio = previewAspectRatio.value;
      const existingPr = (updatedSettings.perRatioConfigs?.[ratio] ?? {}) as Partial<SubtitleOverride>;
      if (currentClip) {
        console.log('[ProjectWorkspaceDialog] Current clip position before sync:', {
          x: currentClip.subtitle_position_x,
          y: currentClip.subtitle_position_y,
          width: currentClip.subtitle_position_width,
        });

        if (currentClip.subtitle_position_y != null) {
          updatedSettings.positionPercentage = currentClip.subtitle_position_y;
        }
        if (currentClip.subtitle_position_width != null) {
          updatedSettings.maxWidth = currentClip.subtitle_position_width;
        }

        console.log('[ProjectWorkspaceDialog] Updated settings after position sync:', {
          positionPercentage: updatedSettings.positionPercentage,
          maxWidth: updatedSettings.maxWidth,
        });
      } else {
        console.warn(
          '[ProjectWorkspaceDialog] Could not find target clip in timelineClips for position sync. ClipId:',
          targetClipId
        );
      }

      const positionX = currentClip?.subtitle_position_x ?? existingPr.position?.x ?? 50;
      const positionY =
        patch.positionPercentage ??
        currentClip?.subtitle_position_y ??
        existingPr.position?.y ??
        updatedSettings.positionPercentage ??
        85;
      const width =
        patch.maxWidth ??
        currentClip?.subtitle_position_width ??
        existingPr.maxWidth ??
        updatedSettings.maxWidth ??
        null;

      // Build/export merges perRatioConfigs[ratio] over root settings. Keep the active
      // preview ratio synchronized so the exported subtitles match what VideoPlayer shows.
      const { perRatioConfigs: _perRatioConfigs, ...settingsForRatio } = updatedSettings;
      updatedSettings = {
        ...updatedSettings,
        positionPercentage: positionY,
        maxWidth: width ?? updatedSettings.maxWidth,
        perRatioConfigs: {
          ...(updatedSettings.perRatioConfigs ?? {}),
          [ratio]: {
            ...existingPr,
            ...settingsForRatio,
            position: { x: positionX, y: positionY },
            positionPercentage: positionY,
            maxWidth: width ?? existingPr.maxWidth ?? updatedSettings.maxWidth,
          },
        },
      };

      activeSubtitleSettings.value = updatedSettings;

      // Save the full settings to the database for the clip whose subtitles are being edited.
      if (targetClipId) {
        try {
          const { updateClipFullSubtitleSettings, updateClipSubtitlePosition } =
            await import('@/services/database/clips');

          console.log('[ProjectWorkspaceDialog] About to save full settings to database:', {
            clipId: targetClipId,
            animationStyle: activeSubtitleSettings.value.animationStyle,
            border1Width: activeSubtitleSettings.value.border1Width,
            border1Color: activeSubtitleSettings.value.border1Color,
            border2Width: activeSubtitleSettings.value.border2Width,
            border2Color: activeSubtitleSettings.value.border2Color,
            fontSize: activeSubtitleSettings.value.fontSize,
            highlightColor: activeSubtitleSettings.value.highlightColor,
          });

          await updateClipFullSubtitleSettings(targetClipId, activeSubtitleSettings.value);

          console.log('[ProjectWorkspaceDialog] Saved subtitle settings to database for clip:', targetClipId);

          // Also save position to the separate columns if we have the clip data
          if (currentClip) {
            currentClip.subtitle_position_x = positionX;
            currentClip.subtitle_position_y = positionY;
            currentClip.subtitle_position_width = width;
            await updateClipSubtitlePosition(targetClipId, positionX, positionY, width);
            console.log('[ProjectWorkspaceDialog] Synced position columns to match JSON:', {
              posX: positionX,
              posY: positionY,
              width,
            });
          }

          console.log(
            '[ProjectWorkspaceDialog] Saved full subtitle settings for clip with current position:',
            targetClipId
          );

          // CRITICAL: Wait for clips data to refresh so updated settings are available
          // Use a promise to wait for the refresh to actually complete
          await new Promise<void>((resolve) => {
            setTimeout(async () => {
              // Refresh MediaPanel clips
              if (mediaPanelRef.value) {
                await mediaPanelRef.value.refreshClips();
              }

              // Refresh timeline clips (this updates the in-memory clip data)
              await loadTimelineClips(props.project!.id);

              console.log('[ProjectWorkspaceDialog] Clips data refreshed after saving subtitle settings');
              resolve();
            }, 50); // Small delay to ensure DB write completes
          });
        } catch (error) {
          console.error('[ProjectWorkspaceDialog] Failed to save subtitle settings:', error);
        }
      }
    }
  }

  function resolveSubtitlePanelRow(panelIndex: number, sourceRow?: Partial<SubtitlePanelTranscriptRow>) {
    const rows = subtitlePanelRows.value;
    const row = sourceRow ?? rows[panelIndex];
    return row;
  }

  function patchSubtitleTranscriptDraft(
    panelIndex: number,
    text: string,
    sourceRow?: Partial<SubtitlePanelTranscriptRow>
  ) {
    const row = resolveSubtitlePanelRow(panelIndex, sourceRow);
    const td = activeTranscriptDataForPlayback.value;
    if (!row || !td?.whisperSegments) return;
    if (row.whisperSegmentIndex == null) return;

    const seg = td.whisperSegments[row.whisperSegmentIndex];
    if (!seg) return;

    if (row.wordIndex != null && row.wordEndIndex != null && seg.words && seg.words[row.wordIndex]) {
      const oldWords = seg.words.slice(row.wordIndex, row.wordEndIndex + 1);
      const replacementTexts = text.trim().split(/\s+/).filter(Boolean);
      if (oldWords.length === 0 || replacementTexts.length !== oldWords.length) {
        seg.text = text;
        return;
      }

      const sourceStart = row.sourceStart ?? oldWords[0]?.start ?? seg.start;
      const sourceEnd = row.sourceEnd ?? oldWords[oldWords.length - 1]?.end ?? seg.end;
      const duration = Math.max(0, sourceEnd - sourceStart);
      const replacementWords = replacementTexts.map((word, index) => {
        const existing = oldWords[index];
        return {
          word,
          start: existing?.start ?? sourceStart + (duration * index) / Math.max(1, replacementTexts.length),
          end: existing?.end ?? sourceStart + (duration * (index + 1)) / Math.max(1, replacementTexts.length),
          confidence: existing?.confidence,
        };
      });

      seg.words.splice(row.wordIndex, oldWords.length, ...replacementWords);
      seg.text = seg.words.map((w) => w.word).join(' ');
      const flat = td.words;
      if (flat?.length) {
        const flatStart = flat.findIndex((fw) => Math.abs(fw.start - sourceStart) < 0.08);
        const flatEnd = flat.findIndex((fw) => Math.abs(fw.end - sourceEnd) < 0.08);
        if (flatStart >= 0 && flatEnd >= flatStart) {
          flat.splice(flatStart, flatEnd - flatStart + 1, ...replacementWords);
        }
      }
    } else {
      seg.text = text;
    }
  }

  function onSubtitleSegmentDraft(panelIndex: number, text: string, sourceRow?: Partial<SubtitlePanelTranscriptRow>) {
    patchSubtitleTranscriptDraft(panelIndex, text, sourceRow);
  }

  async function onSubtitleSegmentCommit(
    panelIndex: number,
    text: string,
    sourceRow?: Partial<SubtitlePanelTranscriptRow>
  ) {
    const projectId = props.project?.id;
    if (!projectId) return;

    const row = resolveSubtitlePanelRow(panelIndex, sourceRow);
    if (!row) return;
    if (row.whisperSegmentIndex == null) return;
    const activeTranscript = activeTranscriptDataForPlayback.value?.transcript;

    const res = await updateTranscriptWhisperCellRange(
      projectId,
      row.whisperSegmentIndex,
      row.wordIndex ?? null,
      row.wordEndIndex ?? null,
      text,
      {
        transcriptId: activeTranscript?.id,
        sourceStart: row.sourceStart,
        sourceEnd: row.sourceEnd,
      }
    );
    if (!res.success) {
      console.error('[ProjectWorkspaceDialog] Transcript save failed:', res.error);
      showError('Could not save transcript', res.error || 'Unknown error');
      await loadTranscriptData(projectId);
      return;
    }
    await loadTranscriptData(projectId);
  }

  // Handle subtitle position change (when user drags/resizes subtitles)
  async function onSubtitlePositionChange(position: { x: number; y: number }, width: number) {
    const targetClipId = resolveTargetClipIdForSubtitleEdit();
    if (!targetClipId) return;
    activeSubtitleSettingsClipId.value = targetClipId;

    // Update the in-memory clip so the computed activeSubtitlePosition reflects immediately
    const clip = getTimelineClipById(targetClipId);
    if (clip) {
      clip.subtitle_position_x = position.x;
      clip.subtitle_position_y = position.y;
      clip.subtitle_position_width = width;
    }

    // CRITICAL: Keep root fields AND perRatioConfigs in sync (Rust FFmpeg reads per-ratio JSON overrides).
    // Without updating perRatioConfigs for the preview ratio, builds could use stale Y/X from VOD defaults
    // while the preview used subtitle_position_* columns — worse when merge skips (50,85) heuristics.
    if (activeSubtitleSettings.value) {
      const ratio = previewAspectRatio.value;
      const prev = activeSubtitleSettings.value as SubtitleSettings;
      const existingPr = (prev.perRatioConfigs?.[ratio] ?? {}) as Partial<SubtitleOverride>;
      const { perRatioConfigs: _perRatioConfigs, ...settingsForRatio } = prev;
      activeSubtitleSettings.value = {
        ...prev,
        positionPercentage: position.y,
        maxWidth: width,
        perRatioConfigs: {
          ...(prev.perRatioConfigs ?? {}),
          [ratio]: {
            ...existingPr,
            ...settingsForRatio,
            position: { x: position.x, y: position.y },
            positionPercentage: position.y,
            maxWidth: width,
          },
        },
      };
    }

    try {
      // Save position to separate columns
      await updateClipSubtitlePosition(targetClipId, position.x, position.y, width);

      // Also save full settings with the updated position
      if (activeSubtitleSettings.value) {
        await updateClipFullSubtitleSettings(targetClipId, activeSubtitleSettings.value);
      }
    } catch (error) {
      console.error('[ProjectWorkspaceDialog] Failed to save subtitle position:', error);
    }
  }

  /** True if the resolved profile includes at least one watermark (column or per-ratio in JSON). */
  function creatorProfileSpecifiesWatermark(profile: CreatorProfileWithLinks): boolean {
    if (profile.watermark_id) return true;
    if (!profile.watermark_settings) return false;
    try {
      const parsed =
        typeof profile.watermark_settings === 'string'
          ? JSON.parse(profile.watermark_settings)
          : profile.watermark_settings;
      if (!parsed || typeof parsed !== 'object') return false;
      for (const key of Object.keys(parsed)) {
        const cfg = parsed[key];
        if (cfg && typeof cfg === 'object' && cfg.watermarkId != null && String(cfg.watermarkId).trim() !== '') {
          return true;
        }
      }
    } catch {
      return false;
    }
    return false;
  }

  /** Only personal/local profiles may auto-apply watermark and intro/outro in workspace (not org-global or campaign). */
  function isPersonalWorkspaceBrandingProfile(profile: CreatorProfileWithLinks): boolean {
    return profile.context_type !== 'organization' && profile.context_type !== 'campaign';
  }

  function projectHasStoredWatermarkId(projectRow: Awaited<ReturnType<typeof getProject>>): boolean {
    if (!projectRow?.default_watermark_settings) return false;
    try {
      const storedSettings = JSON.parse(projectRow.default_watermark_settings);
      return Boolean(storedSettings?.watermarkId);
    } catch {
      return false;
    }
  }

  // Load creator profile and apply their default settings
  async function loadCreatorProfileSettings(projectId: string) {
    try {
      console.log('[ProjectWorkspaceDialog] Loading creator profile for project:', projectId);

      // Reset creator defaults
      creatorDefaultIntro.value = null;
      creatorDefaultOutro.value = null;

      // First, check if the project has default_watermark_settings stored directly
      // This is used when downloading from CreatorProfiles (especially org profiles)
      const project = await getProject(projectId);
      if (project?.default_watermark_settings) {
        console.log('[ProjectWorkspaceDialog] Found project-level watermark settings');
        try {
          const storedSettings = JSON.parse(project.default_watermark_settings);
          if (storedSettings.watermarkId) {
            console.log('[ProjectWorkspaceDialog] Applying project-level watermark:', storedSettings.watermarkId);

            // Parse the per-ratio watermark settings
            let perRatioSettings: Record<string, any> | null = null;
            let defaultPos = { x: 12, y: 92, opacity: 80, scale: 20 };
            if (storedSettings.watermarkSettings) {
              try {
                perRatioSettings =
                  typeof storedSettings.watermarkSettings === 'string'
                    ? JSON.parse(storedSettings.watermarkSettings)
                    : storedSettings.watermarkSettings;

                // If main watermarkId is an org asset, transform per-ratio watermarkIds
                // This handles legacy data where per-ratio watermarkIds were stored as raw server IDs
                // Handles both numbers (3) and numeric strings ("3")
                if (storedSettings.watermarkId?.startsWith('org-asset-') && perRatioSettings) {
                  for (const [ratio, config] of Object.entries(perRatioSettings)) {
                    if (config && typeof config === 'object') {
                      const ratioConfig = config as { watermarkId?: number | string; position?: any };
                      if (ratioConfig.watermarkId != null) {
                        const wmIdStr = String(ratioConfig.watermarkId);
                        if (!wmIdStr.startsWith('org-asset-')) {
                          perRatioSettings[ratio] = {
                            ...ratioConfig,
                            watermarkId: `org-asset-${ratioConfig.watermarkId}`,
                          };
                        }
                      }
                    }
                  }
                }

                // Use 16:9 as the default display position
                if (perRatioSettings) {
                  const ratioConfig = perRatioSettings['16:9'];
                  if (ratioConfig?.position) {
                    defaultPos = ratioConfig.position;
                  }
                }
              } catch (e) {
                console.warn('[ProjectWorkspaceDialog] Failed to parse project watermark settings:', e);
              }
            }

            const newSettings = {
              ...watermarkSettings.value,
              enabled: true,
              watermarkId: storedSettings.watermarkId,
              positionX: defaultPos.x,
              positionY: defaultPos.y,
              opacity: defaultPos.opacity,
              scale: defaultPos.scale,
              perRatioSettings: perRatioSettings as import('@/types').PerRatioWatermarkSettings | null,
            };

            console.log('[ProjectWorkspaceDialog] Applying project-level watermark settings:', {
              watermarkId: newSettings.watermarkId,
              defaultPos,
              hasPerRatioSettings: !!perRatioSettings,
              perRatioSettings: JSON.stringify(perRatioSettings, null, 2),
            });

            await nextTick();
            if (mediaPanelRef.value) {
              mediaPanelRef.value.setWatermarkSettings(newSettings);
            }
            await onWatermarkSettingsChanged(newSettings);

            // Still try to load creator profile for intro/outro even if we have watermark from project
          }
        } catch (e) {
          console.warn('[ProjectWorkspaceDialog] Failed to parse project default_watermark_settings:', e);
        }
      }

      // Read-only discovery for campaigns — never call resolveBrandingProfile here (it persists auto-selection).
      const candidates = await resolveApplicableProfiles(projectId);

      creatorProfileServerId.value = null;
      const orgStreamerCandidate = candidates.find((c) => c.source === 'org-streamer');
      if (orgStreamerCandidate?.profile?.id && !orgStreamerCandidate.profile.id.startsWith('campaign-')) {
        const serverId = parseInt(orgStreamerCandidate.profile.id, 10);
        creatorProfileServerId.value = isNaN(serverId) ? null : serverId;
      }

      let localProfile: CreatorProfileWithLinks | null = null;
      const autoProfile = await resolveAutoBrandingProfile(projectId);

      const savedBrandingId = await getProjectBrandingProfileId(projectId);
      if (savedBrandingId && !isOrgSuppliedAccount()) {
        try {
          const row = await getCreatorProfile(savedBrandingId);
          if (row) localProfile = row;
        } catch {
          /* ignore */
        }
      }
      if (!localProfile && !isOrgSuppliedAccount()) {
        localProfile = await getCreatorProfileByProjectId(projectId);
      }

      const brandingProfile = isOrgSuppliedAccount() ? autoProfile : localProfile;
      creatorProfile.value = brandingProfile;

      if (isOrgSuppliedAccount() && autoProfile?.id && !autoProfile.id.startsWith('campaign-')) {
        const serverId = parseInt(autoProfile.id, 10);
        creatorProfileServerId.value = isNaN(serverId) ? null : serverId;
      }

      console.log('[ProjectWorkspaceDialog] Workspace creator profile:', {
        name: brandingProfile?.name,
        id: brandingProfile?.id,
        context_type: brandingProfile?.context_type,
        creatorProfileServerId: creatorProfileServerId.value,
        orgSupplied: isOrgSuppliedAccount(),
      });

      const applyAutoBranding =
        autoProfile !== null && (isOrgSuppliedAccount() || isPersonalWorkspaceBrandingProfile(autoProfile));

      if (applyAutoBranding && autoProfile) {
        const profile = autoProfile;

        console.log(
          '[ProjectWorkspaceDialog] Applying personal creator branding:',
          profile.name,
          'watermark_id:',
          profile.watermark_id
        );

        // Apply watermark only when project has no stored watermark settings
        if (!projectHasStoredWatermarkId(project) && creatorProfileSpecifiesWatermark(profile)) {
          console.log(
            '[ProjectWorkspaceDialog] Applying creator watermark:',
            profile.watermark_id,
            'current enabled:',
            watermarkSettings.value.enabled,
            'current watermarkId:',
            watermarkSettings.value.watermarkId
          );

          // Parse the creator's per-ratio watermark settings
          let perRatioSettings = null;
          let defaultPos = { x: 12, y: 92, opacity: 80, scale: 20 };
          let effectiveWatermarkId: string | null = profile.watermark_id ?? null;

          if (profile.watermark_settings) {
            try {
              perRatioSettings = JSON.parse(profile.watermark_settings);
              // Use 16:9 as the default display position
              // The structure is { '16:9': { watermarkId, position: { x, y, opacity, scale } } }
              const ratioConfig = perRatioSettings['16:9'];
              if (ratioConfig?.position) {
                defaultPos = ratioConfig.position;
              }
              // IMPORTANT: Use the per-ratio watermarkId if available, as it may differ from
              // the main profile.watermark_id (which can be stale or incorrectly set)
              if (ratioConfig?.watermarkId) {
                effectiveWatermarkId = ratioConfig.watermarkId;
                console.log(
                  '[ProjectWorkspaceDialog] Using per-ratio watermarkId:',
                  effectiveWatermarkId,
                  'instead of profile.watermark_id:',
                  profile.watermark_id
                );
              } else if (!effectiveWatermarkId && perRatioSettings) {
                for (const ratio of ['16:9', '9:16', '1:1', '4:5'] as const) {
                  const wid = perRatioSettings[ratio]?.watermarkId;
                  if (wid != null && String(wid).trim() !== '') {
                    effectiveWatermarkId = String(wid);
                    console.log(
                      '[ProjectWorkspaceDialog] Using per-ratio watermarkId from',
                      ratio,
                      ':',
                      effectiveWatermarkId
                    );
                    break;
                  }
                }
              }
            } catch (e) {
              console.warn('[ProjectWorkspaceDialog] Failed to parse creator watermark settings:', e);
            }
          }

          if (!effectiveWatermarkId) {
            console.warn(
              '[ProjectWorkspaceDialog] Profile indicates watermark but none resolved — clearing inherited watermark'
            );
            const clearedInconsistent: WatermarkSettings = {
              enabled: false,
              watermarkId: null,
              positionX: 12,
              positionY: 92,
              opacity: 80,
              scale: 20,
              perRatioSettings: null,
            };
            await nextTick();
            if (mediaPanelRef.value) {
              mediaPanelRef.value.setWatermarkSettings(clearedInconsistent);
            }
            await onWatermarkSettingsChanged(clearedInconsistent);
          } else {
            const newSettings = {
              ...watermarkSettings.value,
              enabled: true,
              watermarkId: effectiveWatermarkId,
              positionX: defaultPos.x,
              positionY: defaultPos.y,
              opacity: defaultPos.opacity,
              scale: defaultPos.scale,
              perRatioSettings: perRatioSettings,
            };

            console.log('[ProjectWorkspaceDialog] Applying creator watermark settings:', {
              watermarkId: newSettings.watermarkId,
              defaultPos,
              hasPerRatioSettings: !!perRatioSettings,
              perRatioSettings,
            });

            // Wait for next tick to ensure MediaPanel ref is available
            await nextTick();

            // Update MediaPanel's internal state if ref is available
            if (mediaPanelRef.value) {
              mediaPanelRef.value.setWatermarkSettings(newSettings);
            }

            // Always ensure parent state gets updated so VideoPlayer receives the watermark immediately
            await onWatermarkSettingsChanged(newSettings);
          }
        } else if (!projectHasStoredWatermarkId(project)) {
          const cleared: WatermarkSettings = {
            enabled: false,
            watermarkId: null,
            positionX: 12,
            positionY: 92,
            opacity: 80,
            scale: 20,
            perRatioSettings: null,
          };
          console.log('[ProjectWorkspaceDialog] Resolved profile has no watermark — clearing inherited watermark');
          await nextTick();
          if (mediaPanelRef.value) {
            mediaPanelRef.value.setWatermarkSettings(cleared);
          }
          await onWatermarkSettingsChanged(cleared);
        }

        // Load creator's default intro (will be auto-applied when building clips)
        // Use resolveIntroOutroById which handles org-asset-* IDs by downloading from server
        if (profile.intro_id) {
          const introResolved = await resolveIntroOutroById(profile.intro_id);
          if (introResolved) {
            creatorDefaultIntro.value = {
              id: profile.intro_id,
              type: 'intro',
              name: profile.name + ' Intro',
              file_path: introResolved.filePath,
              duration: introResolved.duration,
              thumbnail_path: null,
            } as IntroOutro;
            console.log('[ProjectWorkspaceDialog] Loaded creator default intro:', profile.intro_id);
          }
        }

        // Load creator's default outro (will be auto-applied when building clips)
        if (profile.outro_id) {
          const outroResolved = await resolveIntroOutroById(profile.outro_id);
          if (outroResolved) {
            creatorDefaultOutro.value = {
              id: profile.outro_id,
              type: 'outro',
              name: profile.name + ' Outro',
              file_path: outroResolved.filePath,
              duration: outroResolved.duration,
              thumbnail_path: null,
            } as IntroOutro;
            console.log('[ProjectWorkspaceDialog] Loaded creator default outro:', profile.outro_id);
          }
        }
      } else if (!projectHasStoredWatermarkId(project)) {
        console.log('[ProjectWorkspaceDialog] No auto branding profile for project:', projectId);
        const cleared: WatermarkSettings = {
          enabled: false,
          watermarkId: null,
          positionX: 12,
          positionY: 92,
          opacity: 80,
          scale: 20,
          perRatioSettings: null,
        };
        await nextTick();
        if (mediaPanelRef.value) {
          mediaPanelRef.value.setWatermarkSettings(cleared);
        }
        await onWatermarkSettingsChanged(cleared);
      }

      // For free tier users, admin-configured branding OVERRIDES any project/creator watermark
      {
        const { useFreeTierBranding } = await import('@/composables/useFreeTierBranding');
        const { getBrandingIfFreeTier } = useFreeTierBranding();
        const adminBranding = await getBrandingIfFreeTier();

        console.log('[ProjectWorkspaceDialog] Checking free tier branding:', {
          hasBranding: !!adminBranding,
          watermark_id: adminBranding?.watermark_id,
          watermark_url: adminBranding?.watermark_url,
        });

        if (adminBranding) {
          console.log(
            '[ProjectWorkspaceDialog] Free tier user detected, applying admin branding (overrides project/creator watermark)'
          );

          // Apply admin watermark settings — overrides any previously set watermark
          if (adminBranding.watermark_id) {
            console.log('[ProjectWorkspaceDialog] Admin watermark ID:', adminBranding.watermark_id);

            // Parse per-ratio settings to get default position
            let perRatioSettings = null;
            let defaultPos = { x: 12, y: 92, opacity: 80, scale: 20 };
            let effectiveWatermarkId = adminBranding.watermark_id;

            if (adminBranding.watermark_settings) {
              try {
                perRatioSettings =
                  typeof adminBranding.watermark_settings === 'string'
                    ? JSON.parse(adminBranding.watermark_settings)
                    : adminBranding.watermark_settings;

                const ratioConfig = perRatioSettings['16:9'];
                if (ratioConfig?.position) {
                  defaultPos = ratioConfig.position;
                }
                // Use per-ratio watermarkId if available
                if (ratioConfig?.watermarkId) {
                  effectiveWatermarkId = ratioConfig.watermarkId;
                }
              } catch (e) {
                console.warn('[ProjectWorkspaceDialog] Failed to parse admin watermark settings:', e);
              }
            }

            const newSettings = {
              enabled: true,
              watermarkId: effectiveWatermarkId,
              positionX: defaultPos.x,
              positionY: defaultPos.y,
              opacity: defaultPos.opacity,
              scale: defaultPos.scale,
              // Pass admin per-ratio settings for position data.
              // The watcher skips per-ratio watermarkId overrides for org-asset IDs,
              // so these only affect position/opacity/scale per ratio — not which image loads.
              perRatioSettings: perRatioSettings,
            };

            console.log('[ProjectWorkspaceDialog] Applying admin watermark settings:', {
              watermarkId: newSettings.watermarkId,
            });

            // Pre-set currentWatermarkId to the effective watermark ID BEFORE updating
            // watermarkSettings — this ensures the watcher sees no change and skips reload
            currentWatermarkId.value = effectiveWatermarkId;

            if (mediaPanelRef.value) {
              mediaPanelRef.value.setWatermarkSettings(newSettings);
            }
            watermarkSettings.value = newSettings;

            // Download watermark via presigned URL (bypasses org-asset system)
            if (adminBranding.watermark_url) {
              console.log('[ProjectWorkspaceDialog] Downloading free tier watermark via presigned URL');
              try {
                const dataUrl = await invoke<string>('download_url_as_data_url', { url: adminBranding.watermark_url });
                const dimensions = await new Promise<{ width: number; height: number } | null>((resolve) => {
                  const img = new Image();
                  img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
                  img.onerror = () => resolve(null);
                  img.src = dataUrl;
                });
                currentWatermarkData.value = {
                  dataUrl,
                  width: dimensions?.width || undefined,
                  height: dimensions?.height || undefined,
                };
                console.log('[ProjectWorkspaceDialog] Free tier watermark loaded:', {
                  width: dimensions?.width,
                  height: dimensions?.height,
                });
              } catch (dlErr) {
                console.error('[ProjectWorkspaceDialog] Failed to download free tier watermark:', dlErr);
                await loadWatermarkDataById(adminBranding.watermark_id);
              }
            } else {
              await loadWatermarkDataById(adminBranding.watermark_id);
            }
          }

          // Load admin intro (will be auto-applied when building clips)
          if (adminBranding.intro) {
            creatorDefaultIntro.value = adminBranding.intro as any;
            console.log('[ProjectWorkspaceDialog] Loaded admin default intro:', adminBranding.intro.name);
          }

          // Load admin outro (will be auto-applied when building clips)
          if (adminBranding.outro) {
            creatorDefaultOutro.value = adminBranding.outro as any;
            console.log('[ProjectWorkspaceDialog] Loaded admin default outro:', adminBranding.outro.name);
          }
        }
      }
    } catch (error) {
      console.error('[ProjectWorkspaceDialog] Failed to load creator profile:', error);
      creatorProfile.value = null;
      creatorDefaultIntro.value = null;
      creatorDefaultOutro.value = null;
    }
  }

  // Helper function to load subtitle settings from preset (fallback when no full settings saved)
  function loadSubtitleSettingsFromPreset(clip: any) {
    const settings = captionPresetSettings(
      clip.subtitle_preset_id,
      clip.subtitle_position_y ?? 85,
      clip.subtitle_position_width ?? 90
    );
    if (!settings) return;
    activeSubtitleSettings.value = settings;
    activeSubtitleSettingsClipId.value = clip.id ?? null;
  }

  // Function to handle clip playback
  async function onPlayClip(clip: any) {
    console.log('[ProjectWorkspaceDialog] onPlayClip called with clip:', {
      id: clip.id,
      title: clip.title,
      type: clip.type,
      segmentsCount: clip.segments?.length,
      segments: clip.segments,
    });

    workspacePlaybackIsBuiltExport.value = false;
    workspaceVideoTimeIsSourceAbsolute.value = true;

    // Set guard flag BEFORE stopping playback to prevent watcher from clearing currentlyPlayingClipId
    skipPlaybackEndedClear = true;

    // Stop any existing playback first
    stopSegmentedPlayback();

    // Wait for stopSegmentedPlayback to complete and state to settle
    await nextTick();

    // Track the currently playing clip AFTER stopping previous playback
    currentlyPlayingClipId.value = clip.id;
    lastPlayedClipId.value = clip.id;
    selectedClipId.value = clip.id;
    selectedCreatorSkillEdit.value = await getCreatorSkillEdit(clip.id);

    // Set hover states to the playing clip so it highlights in both panel and timeline
    hoveredClipId.value = clip.id;
    hoveredTimelineClipId.value = clip.id;
    console.log('[ProjectWorkspaceDialog] Set currentlyPlayingClipId to:', clip.id);
    await loadTranscriptDataForSelfContainedClip(clip);

    // CRITICAL: Fetch the FULL clip data from the database to get subtitle_settings
    // The clip object passed in might not have all fields populated
    let fullClip = clip;
    try {
      const { getClip } = await import('@/services/database/clips');
      const dbClip = await getClip(clip.id);
      if (dbClip) {
        fullClip = dbClip;
        console.log('[ProjectWorkspaceDialog] Loaded full clip data from database:', {
          clipId: fullClip.id,
          hasSubtitleSettings: !!fullClip.subtitle_settings,
          subtitleSettingsType: typeof fullClip.subtitle_settings,
          subtitleSettingsLength: fullClip.subtitle_settings ? fullClip.subtitle_settings.length : 0,
          presetId: fullClip.subtitle_preset_id,
        });
      }
    } catch (error) {
      console.warn('[ProjectWorkspaceDialog] Failed to load full clip data, using passed clip:', error);
    }

    // Set subtitle settings for this clip (persists during playback)
    if (fullClip.subtitle_enabled && fullClip.subtitle_preset_id) {
      console.log('[ProjectWorkspaceDialog] Loading subtitle settings for clip:', {
        clipId: fullClip.id,
        hasSubtitleSettings: !!fullClip.subtitle_settings,
        subtitleSettingsType: typeof fullClip.subtitle_settings,
        subtitleSettingsLength: fullClip.subtitle_settings ? fullClip.subtitle_settings.length : 0,
        presetId: fullClip.subtitle_preset_id,
      });

      // First, try to load full settings from database if they exist
      if (fullClip.subtitle_settings) {
        try {
          const savedSettings =
            typeof fullClip.subtitle_settings === 'string'
              ? JSON.parse(fullClip.subtitle_settings)
              : fullClip.subtitle_settings;

          console.log('[ProjectWorkspaceDialog] Parsed subtitle_settings:', {
            animationStyle: savedSettings.animationStyle,
            textColor: savedSettings.textColor,
            border1Width: savedSettings.border1Width,
            border2Width: savedSettings.border2Width,
          });

          // Override from columns only for deliberate workspace edits — not legacy detection (50,85).
          if (fullClip.subtitle_position_y != null && clipSubtitlePositionLooksUserPlaced(fullClip)) {
            savedSettings.positionPercentage = fullClip.subtitle_position_y;
          }
          if (fullClip.subtitle_position_width != null) {
            savedSettings.maxWidth = fullClip.subtitle_position_width;
          }

          activeSubtitleSettings.value = savedSettings;
          activeSubtitleSettingsClipId.value = fullClip.id ?? clip.id ?? null;
          console.log(
            '[ProjectWorkspaceDialog] Loaded full subtitle settings from database for clip:',
            fullClip.id,
            'with position override:',
            fullClip.subtitle_position_y
          );
        } catch (error) {
          console.error('[ProjectWorkspaceDialog] Failed to parse subtitle_settings JSON:', error);
          // Fall back to preset
          loadSubtitleSettingsFromPreset(fullClip);
        }
      } else {
        // Fall back to preset if no full settings saved
        console.warn('[ProjectWorkspaceDialog] No subtitle_settings found in clip object, falling back to preset');
        loadSubtitleSettingsFromPreset(fullClip);
      }

      const layout = mergePlaybackSubtitleDefaults();
      if (activeSubtitleSettings.value && layout) {
        activeSubtitleSettings.value = applyWorkspaceLayoutToClipPlaybackSettings(
          activeSubtitleSettings.value,
          layout,
          fullClip
        );
      }
    } else {
      activeSubtitleSettings.value = undefined;
      activeSubtitleSettingsClipId.value = null;
      console.log('[ProjectWorkspaceDialog] No subtitles for this clip');
    }

    // Reveal the clip in the timeline (makes it visible if hidden)
    if (timelineRef.value) {
      timelineRef.value.revealClip(clip.id);
    }

    // Scroll timeline to the clip (after revealing, wait for DOM to update)
    await nextTick();
    scrollToClipInTimeline(clip.id);

    // Determine how to play this clip:
    // 1. If it has a built_file_path, play that (self-contained export)
    // 2. If it's a manual/auto clip with its own file, load and play that with segments
    // 3. Otherwise, load the project's source video and play segments

    const rawSkillSelection = selectedCreatorSkillEdit.value?.selectedVersion === 'raw';
    const editedPath = selectedCreatorSkillEdit.value?.selectedVersion === 'edited'
      ? selectedCreatorSkillEdit.value.edited?.path
      : null;
    const sourceBacked = !editedPath && (rawSkillSelection || usesProjectSource(fullClip, currentVideo.value));
    const builtFilePath = editedPath || (rawSkillSelection ? null : clip.built_file_path);
    const hasBuiltFile = builtFilePath && builtFilePath.trim() !== '';

    // Manual/auto clips from livestream have their own extracted file
    const isManualOrAutoClip = clip.session_prompt === 'Manual clip creation' || clip.session_prompt?.includes('auto');

    const clipOwnFile = clip.filename || clip.file_path;
    const hasClipOwnFile = clipOwnFile && clipOwnFile.trim() !== '';

    console.log('[ProjectWorkspaceDialog] Clip detection:', {
      clipId: clip.id,
      session_prompt: clip.session_prompt,
      file_path: clip.file_path,
      built_file_path: clip.built_file_path,
      filename: clip.filename,
      hasBuiltFile,
      isManualOrAutoClip,
      hasClipOwnFile,
    });

    // Priority 1: Built clips - these are self-contained exports
    if (hasBuiltFile && !sourceBacked) {
      console.log('[ProjectWorkspaceDialog] Loading built clip file:', builtFilePath);
      const loaded = await loadVideoFromPath(builtFilePath);
      if (loaded) {
        workspacePlaybackIsBuiltExport.value = true;
        workspaceVideoTimeIsSourceAbsolute.value = false;
        // For built clips, we just play from start - the whole file is the clip
        // Wait for the video element to be ready after loading
        await nextTick();

        // Wait a bit more for the video element to actually render and be accessible
        await new Promise((resolve) => setTimeout(resolve, 100));

        if (videoElement.value) {
          videoElement.value.currentTime = 0;
          // Set isPlaying immediately so UI updates right away
          isPlaying.value = true;
          videoElement.value.play().catch((err) => {
            console.warn('[ProjectWorkspaceDialog] Autoplay prevented for built clip:', err);
            isPlaying.value = false;
          });
        }

        // Clear guard flag and timeout since we're done with this playback
        if (skipPlaybackEndedClearTimeout) {
          clearTimeout(skipPlaybackEndedClearTimeout);
          skipPlaybackEndedClearTimeout = null;
        }
        skipPlaybackEndedClear = false;

        return;
      }
    }

    // Priority 2: Manual/auto clips with their own extracted file
    if (isManualOrAutoClip && hasClipOwnFile && !sourceBacked) {
      const isDifferentFile = currentFilePath.value !== clipOwnFile;
      const needsVideoLoad = !currentFilePath.value || isDifferentFile;

      let loaded = true;
      if (needsVideoLoad) {
        console.log('[ProjectWorkspaceDialog] Loading manual/auto clip as main video source:', clipOwnFile);
        loaded = await loadVideoFromPath(clipOwnFile);
      }

      if (loaded) {
        workspaceVideoTimeIsSourceAbsolute.value = false;
        // Wait for video to be ready
        await nextTick();
        let durationAttempts = 0;
        while (
          (!duration.value || !Number.isFinite(duration.value)) &&
          durationAttempts < 50
        ) {
          await new Promise((resolve) => setTimeout(resolve, 50));
          durationAttempts++;
        }

        const clipDuration = duration.value;
        if (!(clipDuration > 0) || !Number.isFinite(clipDuration)) {
          skipPlaybackEndedClear = false;
          return;
        }
        const adjustedSegments = workspaceClipSegments({
          ...clip,
          ...fullClip,
          current_version_segments: getClipTimelineSegments(clip),
        }, null, clipDuration).map((segment, index) => ({
          ...segment,
          id: 'id' in segment ? segment.id : `trim-${clip.id}-${index}`,
          clip_version_id: clip.current_version_id || clip.id,
          segment_index: index,
          transcript_raw_json: 'transcript_raw_json' in segment ? segment.transcript_raw_json : null,
          audio_peaks: null,
          created_at: Date.now(),
        }));

        console.log('[ProjectWorkspaceDialog] Playing manual/auto clip with adjusted segments:', adjustedSegments);
        playClipSegments(adjustedSegments as any);

        // Update timelineClips to show the adjusted clip in the timeline
        // This is critical - the timeline needs the clip with 0-based timestamps
        timelineClips.value = [
          {
            id: clip.id,
            title: clip.title || clip.name || 'Manual Clip',
            filename: clipOwnFile,
            type: 'continuous',
            segments: adjustedSegments.map((seg: any) => ({
              ...seg,
              start_time: seg.start_time,
              end_time: seg.end_time,
              duration: seg.duration,
              transcript: seg.transcript,
            })),
            total_duration: clipDuration,
            combined_transcript: clip.combined_transcript || clip.current_version_description || '',
            virality_score: clip.virality_score || 0,
            current_version_virality_score: clip.current_version_virality_score || 0,
            reason: clip.reason || 'Manual clip',
            socialMediaPost: clip.socialMediaPost || '',
            run_number: clip.run_number,
            run_color: clip.run_color,
            session_prompt: clip.session_prompt,
            current_version_start_time: clip.current_version_start_time ?? clip.start_time ?? null,
            current_version_end_time: clip.current_version_end_time ?? clip.end_time ?? null,
            clip_text_overlay: fullClip.clip_text_overlay ?? clip.clip_text_overlay ?? null,
            subtitle_enabled: fullClip.subtitle_enabled,
            subtitle_preset_id: fullClip.subtitle_preset_id ?? null,
            subtitle_position_x: fullClip.subtitle_position_x ?? null,
            subtitle_position_y: fullClip.subtitle_position_y ?? null,
            subtitle_position_width: fullClip.subtitle_position_width ?? null,
            subtitle_settings: fullClip.subtitle_settings ?? null,
          },
        ];

        // Clear guard flag
        if (skipPlaybackEndedClearTimeout) {
          clearTimeout(skipPlaybackEndedClearTimeout);
          skipPlaybackEndedClearTimeout = null;
        }
        skipPlaybackEndedClear = false;

        return;
      }
    }

    // Priority 3: Non-built VOD clips - need to load the project's source video
    // These clips don't have built files yet and aren't manual/auto clips
    const needsSourceVideo = sourceBacked || (!hasBuiltFile && !isManualOrAutoClip);

    if (needsSourceVideo) {
      // Check if the current video is different from the project's raw video
      const projectVideo = currentVideo.value;
      const projectFilePath = rawSkillSelection
        ? selectedCreatorSkillEdit.value?.rawSource.path || projectVideo?.file_path
        : projectVideo?.file_path;

      // If we don't have the right source video loaded, load it
      if (!projectFilePath || !sameMediaPath(currentFilePath.value, projectFilePath)) {
        console.log('[ProjectWorkspaceDialog] Loading project source video for non-built VOD clip');
        if (rawSkillSelection && selectedCreatorSkillEdit.value?.rawSource.path) {
          const loaded = await loadVideoFromPath(selectedCreatorSkillEdit.value.rawSource.path);
          if (!loaded) {
            skipPlaybackEndedClear = false;
            showError('Raw clip unavailable', 'The original VOD file could not be opened.');
            return;
          }
        } else {
          await loadVideoForProject();
        }

        // Wait for video to be ready and metadata to load
        await nextTick();
        await new Promise((resolve) => setTimeout(resolve, 100));

        // Wait for duration to be available (video metadata loaded)
        let attempts = 0;
        while ((!duration.value || duration.value === 0) && attempts < 50) {
          await new Promise((resolve) => setTimeout(resolve, 50));
          attempts++;
        }

        if (!duration.value || duration.value === 0) {
          console.warn('[ProjectWorkspaceDialog] Video duration not available after loading, cannot play clip');
          currentlyPlayingClipId.value = null;
          if (skipPlaybackEndedClearTimeout) {
            clearTimeout(skipPlaybackEndedClearTimeout);
            skipPlaybackEndedClearTimeout = null;
          }
          skipPlaybackEndedClear = false;
          return;
        }

        console.log('[ProjectWorkspaceDialog] Video loaded, duration:', duration.value);
      }
    }

    // Get segments from the clip (for raw video scrubbing)
    // Note: transformed clips have `segments` directly (from transformClipsForTimeline),
    // while raw ClipWithVersion objects have `current_version_segments`
    let segments: any[] = [];

    console.log('[ProjectWorkspaceDialog] Playing clip:', {
      clipId: clip.id,
      hasSegments: !!clip.segments,
      segmentsLength: clip.segments?.length,
      hasCurrentVersionSegments: !!clip.current_version_segments,
      currentVersionSegmentsLength: clip.current_version_segments?.length,
      currentVersion: clip.current_version,
    });

    if (rawSkillSelection && selectedCreatorSkillEdit.value?.rawSource.segments.length) {
      segments = selectedCreatorSkillEdit.value.rawSource.segments.map((segment, index) => ({
        id: `skill-raw-${clip.id}-${index}`,
        clip_version_id: clip.current_version_id || clip.id,
        segment_index: index,
        start_time: segment.start,
        end_time: segment.end,
        duration: segment.end - segment.start,
        transcript: null,
        created_at: Date.now(),
      }));
    } else if (clip.segments && Array.isArray(clip.segments) && clip.segments.length > 0) {
      // Use segments from transformed clip format (Timeline clips)
      console.log('[ProjectWorkspaceDialog] Using clip.segments');
      segments = clip.segments.map((segment: any, index: number) => ({
        id: segment.id || `segment-${clip.id}-${index}`,
        clip_version_id: segment.clip_version_id || clip.id,
        segment_index: segment.segment_index ?? index,
        start_time: segment.start_time,
        end_time: segment.end_time,
        duration: segment.duration || segment.end_time - segment.start_time,
        transcript: segment.transcript || null,
        created_at: segment.created_at || Date.now(),
      }));
    } else if (
      clip.current_version_segments &&
      Array.isArray(clip.current_version_segments) &&
      clip.current_version_segments.length > 0
    ) {
      // Use the proper segments from database (raw ClipWithVersion format)
      console.log('[ProjectWorkspaceDialog] Using clip.current_version_segments:', clip.current_version_segments);
      segments = clip.current_version_segments.map((segment: any) => ({
        id: segment.id,
        clip_version_id: segment.clip_version_id,
        segment_index: segment.segment_index,
        start_time: segment.start_time,
        end_time: segment.end_time,
        duration: segment.duration || segment.end_time - segment.start_time,
        transcript: segment.transcript || null,
        created_at: segment.created_at,
      }));
    } else if (clip.current_version) {
      // Fallback: create single segment from version timing (raw format)
      console.log('[ProjectWorkspaceDialog] Using fallback - clip.current_version');
      segments = [
        {
          id: `fallback-${clip.id}`,
          clip_version_id: clip.current_version.id || clip.id,
          segment_index: 0,
          start_time: clip.current_version.start_time || 0,
          end_time: clip.current_version.end_time || 0,
          duration: (clip.current_version.end_time || 0) - (clip.current_version.start_time || 0),
          transcript: clip.current_version.description || null,
          created_at: Date.now(),
        },
      ];
    } else if (clip.current_version_start_time !== undefined && clip.current_version_end_time !== undefined) {
      // Fallback: create single segment from version timing properties (from getClipsWithBuildStatus)
      console.log('[ProjectWorkspaceDialog] Using fallback - current_version_start_time/end_time');
      segments = [
        {
          id: `fallback-${clip.id}`,
          clip_version_id: clip.current_version_id || clip.id,
          segment_index: 0,
          start_time: clip.current_version_start_time,
          end_time: clip.current_version_end_time,
          duration: clip.current_version_end_time - clip.current_version_start_time,
          transcript: clip.current_version_description || null,
          created_at: Date.now(),
        },
      ];
    } else if (clip.start_time !== undefined && clip.end_time !== undefined) {
      // Fallback: use clip's own start_time/end_time (manual/auto-detected clips)
      console.log('[ProjectWorkspaceDialog] Using fallback - clip.start_time/end_time');
      segments = [
        {
          id: `fallback-${clip.id}`,
          clip_version_id: clip.current_version_id || clip.id,
          segment_index: 0,
          start_time: clip.start_time,
          end_time: clip.end_time,
          duration: clip.end_time - clip.start_time,
          transcript: clip.current_version_description || clip.name || null,
          created_at: Date.now(),
        },
      ];
    } else if (clip.total_duration > 0) {
      // Last resort: use total_duration from transformed clip
      console.log('[ProjectWorkspaceDialog] Using last resort - clip.total_duration');
      segments = [
        {
          id: `fallback-${clip.id}`,
          clip_version_id: clip.id,
          segment_index: 0,
          start_time: 0,
          end_time: clip.total_duration,
          duration: clip.total_duration,
          transcript: clip.combined_transcript || null,
          created_at: Date.now(),
        },
      ];
    }

    console.log('[ProjectWorkspaceDialog] Final segments to play:', {
      count: segments.length,
      segments: segments.map((s) => ({
        start: s.start_time,
        end: s.end_time,
        duration: s.duration,
      })),
    });

    if (segments.length > 0) {
      // Ensure we have valid segments before playing
      console.log('[ProjectWorkspaceDialog] Validating segments. Video duration:', duration.value);

      const validSegments = segments.filter((s) => {
        const isValid = s.start_time >= 0 && s.end_time > s.start_time && s.end_time <= duration.value;

        if (!isValid) {
          console.warn('[ProjectWorkspaceDialog] Invalid segment:', {
            start: s.start_time,
            end: s.end_time,
            duration: s.duration,
            videoDuration: duration.value,
            startValid: s.start_time >= 0,
            endValid: s.end_time > s.start_time,
            withinDuration: s.end_time <= duration.value,
          });
        }

        return isValid;
      });

      if (validSegments.length > 0) {
        console.log('[ProjectWorkspaceDialog] Playing', validSegments.length, 'valid segments');
        currentTime.value = validSegments[0].start_time;
        playClipSegments(validSegments);
        await nextTick();
        await timelineRef.value?.focusSelectedClip(clip.id);
      } else {
        console.warn('[ProjectWorkspaceDialog] No valid segments found for clip:', clip.id);
        currentlyPlayingClipId.value = null;
      }
    } else {
      console.warn('[ProjectWorkspaceDialog] No segments found for clip:', clip.id);
      currentlyPlayingClipId.value = null;
    }
  }

  // Function to handle video seeking from clip clicks
  function onSeekVideo(time: number) {
    if (videoElement.value) {
      // Stop any existing segment playback
      stopSegmentedPlayback();

      // Clear currently playing clip
      currentlyPlayingClipId.value = null;

      // Seek to the specified time
      videoElement.value.currentTime = time;
    }
  }

  // Function to seek to a time and start playback (used by timeline context menu)
  function onPlayFromTime(time: number) {
    if (videoElement.value) {
      // Stop any existing segment playback
      stopSegmentedPlayback();

      // Clear currently playing clip
      currentlyPlayingClipId.value = null;

      // Seek to the specified time
      videoElement.value.currentTime = time;

      // Start playback and update state
      videoElement.value
        .play()
        .then(() => {
          isPlaying.value = true;
        })
        .catch((error) => {
          console.error('[ProjectWorkspaceDialog] Error playing video:', error);
        });
    }
  }

  async function onEditFullProject() {
    const project = props.project;
    if (!project) return;

    try {
      const rawVideos = await resolveRawVideosForProject(project.id, project.parent_id);
      const primary = pickPrimaryRawVideo(rawVideos);

      if (!primary) {
        showError(
          'No Source Video',
          'No full-length source video found for this project. Download or attach a video first.'
        );
        return;
      }

      const existingProjects = await getVideoEditorProjectsForRawVideo(primary.id);
      if (existingProjects.length > 0) {
        isFullProjectEditorOpen.value = true;
        existingProjectForClip.value = existingProjects[0];
        pendingFullProjectEdit.value = {
          projectId: project.id,
          projectName: project.name,
          rawVideoId: primary.id,
        };
        showExistingProjectDialog.value = true;
        return;
      }

      await openFullProjectInNewEditor(project.id, project.name, project.parent_id);
    } catch (error) {
      console.error('[ProjectWorkspaceDialog] Failed to open full project in editor:', error);
      showError('Failed to Open Editor', 'Could not open the full project in the video editor.');
    }
  }

  async function openFullProjectInNewEditor(projectId: string, projectName: string, parentProjectId?: string | null) {
    isCreatingProject.value = true;

    try {
      const result = await createVideoEditorProjectFromProject({
        projectId,
        projectName,
        parentProjectId,
      });

      console.log('[ProjectWorkspaceDialog] Full-project video editor created:', {
        projectId: result.projectId,
        libraryProjectId: projectId,
      });

      router.push({ path: '/editor', query: { projectId: result.projectId } });
    } catch (error) {
      console.error('[ProjectWorkspaceDialog] Failed to create full-project editor:', error);
      showError('Failed to Open Editor', 'Could not create video editor project. Please try again.');
    } finally {
      isCreatingProject.value = false;
    }
  }

  async function onQuickEditClip(clipId: string) {
    const title = getTimelineClipById(clipId)?.title || 'Untitled Clip';
    await startQuickEdit({ id: clipId, title }, (template) => onEditClip(clipId, template));
  }

  // Open the clip in the video editor
  async function onEditClip(clipId: string, template?: string) {
    isFullProjectEditorOpen.value = false;
    pendingFullProjectEdit.value = null;

    // Find the clip in our local data
    const clip = timelineClips.value.find((c: any) => c.id === clipId);
    if (!clip) {
      console.warn('[ProjectWorkspaceDialog] Clip not found for editing:', clipId);
      return;
    }

    const skillEdit = await getCreatorSkillEdit(clipId);
    // Templates lay out the original footage, so they skip the finished AI edit
    if (skillEdit?.selectedVersion === 'edited' && !template) {
      if (!skillEdit.aiSessionId || !skillEdit.edited?.path) {
        showError('Edit still processing', 'Choose Raw to edit the original clip now.');
        return;
      }
      await router.push({ path: '/ai-video/session', query: { session: String(skillEdit.aiSessionId) } });
      return;
    }

    // Get the clip's start and end times from segments
    let startTime = 0;
    let endTime = duration.value;

    if (clip.segments && clip.segments.length > 0) {
      startTime = Math.min(...clip.segments.map((s: any) => s.start_time));
      endTime = Math.max(...clip.segments.map((s: any) => s.end_time));
    }

    // Build segments array
    let segments: { start_time: number; end_time: number }[];
    if (clip.segments && clip.segments.length > 0) {
      segments = clip.segments.map((s: any) => ({
        start_time: s.start_time,
        end_time: s.end_time,
      }));
    } else {
      segments = [{ start_time: startTime, end_time: endTime }];
    }

    let clipTitle = clip.title || 'Untitled Clip';
    // Templates cut the facecam and gameplay out of the original footage, never out of a finished build
    let forceRawSource = !!template;
    let sourcePath: string | undefined;
    if (skillEdit) {
      clipTitle = `${clipTitle} (Raw)`;
      segments = skillEdit.rawSource.segments.map(({ start, end }) => ({ start_time: start, end_time: end }));
      forceRawSource = true;
      sourcePath = skillEdit.rawSource.path;
    }

    // Check if there are existing video editor projects for this clip
    try {
      const existingProjects = await getVideoEditorProjectsForClip(clipId);

      if (existingProjects.length > 0) {
        // Show the existing project dialog
        existingProjectForClip.value = existingProjects[0]; // Use most recently updated
        pendingClipToEdit.value = {
          clipId,
          startTime,
          endTime,
          title: clipTitle,
          segments,
          template,
          forceRawSource,
          sourcePath,
        };
        showExistingProjectDialog.value = true;
        return;
      }
    } catch (error) {
      console.warn('[ProjectWorkspaceDialog] Failed to check for existing projects:', error);
      // Continue to create a new project
    }

    // No existing project - create a new video editor project
    await openClipInNewProject(clipId, clipTitle, startTime, endTime, segments, forceRawSource, sourcePath, template);
  }

  // Open clip in a new video editor project
  async function openClipInNewProject(
    clipId: string,
    clipTitle: string,
    startTime: number,
    endTime: number,
    segments: { start_time: number; end_time: number }[],
    forceRawSource = false,
    sourcePath?: string,
    template?: string,
  ) {
    isCreatingProject.value = true;

    try {
      const result = await createVideoEditorProjectFromClip({
        clipId,
        clipTitle,
        videoSrc: sourcePath || videoSrc.value,
        clipStartTime: startTime,
        clipEndTime: endTime,
        clipSegments: segments,
        forceRawSource,
        rawVideoParentProjectId: props.project?.parent_id ?? null,
      });

      console.log('[ProjectWorkspaceDialog] Video editor project created:', {
        projectId: result.projectId,
        clipId,
        clipTitle,
      });

      // Add clip to in-editor tracking
      await inEditorStore.addClip({
        clipId,
        projectId: props.project?.id ?? null,
        projectNameSnapshot: props.project?.name ?? null,
        origin: 'project',
        assetPath: sourcePath || videoSrc.value,
      });

      console.log('[ProjectWorkspaceDialog] Navigating to editor with projectId:', result.projectId);

      // Navigate to the new OpenCut editor, which applies a Quick Edits template once loaded
      // Don't close the dialog - the route change will handle cleanup
      if (template) queueTemplate(result.projectId, template);
      router.push({ path: '/editor', query: { projectId: result.projectId } });
    } catch (error) {
      console.error('[ProjectWorkspaceDialog] Failed to create video editor project:', error);
      showError('Failed to Open Editor', 'Could not create video editor project. Please try again.');
    } finally {
      isCreatingProject.value = false;
    }
  }

  // Open clip in an existing video editor project
  async function openClipInExistingProject(project: VideoEditorProject) {
    if (isFullProjectEditorOpen.value) {
      console.log('[ProjectWorkspaceDialog] Opening existing full-project editor:', {
        projectId: project.id,
        rawVideoId: pendingFullProjectEdit.value?.rawVideoId,
      });
      isFullProjectEditorOpen.value = false;
      pendingFullProjectEdit.value = null;
      showExistingProjectDialog.value = false;
      existingProjectForClip.value = null;
      router.push({ path: '/editor', query: { projectId: project.id } });
      return;
    }

    const pending = pendingClipToEdit.value;
    if (!pending) return;

    console.log('[ProjectWorkspaceDialog] Opening existing project:', {
      projectId: project.id,
      clipId: pending.clipId,
      clipTitle: pending.title,
    });

    // Add clip to in-editor tracking (re-opening existing project)
    await inEditorStore.addClip({
      clipId: pending.clipId,
      projectId: props.project?.id ?? null,
      projectNameSnapshot: props.project?.name ?? null,
      origin: 'project',
      assetPath: videoSrc.value,
    });

    // Clear pending state
    pendingClipToEdit.value = null;
    showExistingProjectDialog.value = false;
    existingProjectForClip.value = null;

    console.log('[ProjectWorkspaceDialog] Navigating to editor with projectId:', project.id);

    if (pending.template) queueTemplate(project.id, pending.template);

    // Navigate to the OpenCut editor
    // Don't close the dialog - the route change will handle cleanup
    router.push({ path: '/editor', query: { projectId: project.id } });
  }

  // Handle existing project dialog - open existing
  function onOpenExistingProject() {
    if (existingProjectForClip.value) {
      openClipInExistingProject(existingProjectForClip.value);
    }
  }

  // Handle existing project dialog - create new
  async function onCreateNewProject() {
    if (isFullProjectEditorOpen.value) {
      const pending = pendingFullProjectEdit.value;
      showExistingProjectDialog.value = false;
      existingProjectForClip.value = null;
      isFullProjectEditorOpen.value = false;

      if (pending) {
        await openFullProjectInNewEditor(pending.projectId, pending.projectName, props.project?.parent_id ?? null);
      }

      pendingFullProjectEdit.value = null;
      return;
    }

    const pending = pendingClipToEdit.value;
    if (!pending) return;

    showExistingProjectDialog.value = false;
    existingProjectForClip.value = null;

    await openClipInNewProject(
      pending.clipId,
      pending.title,
      pending.startTime,
      pending.endTime,
      pending.segments,
      pending.forceRawSource,
      pending.sourcePath,
      pending.template
    );

    pendingClipToEdit.value = null;
  }

  // Handle existing project dialog - cancel
  function onExistingProjectCancel() {
    showExistingProjectDialog.value = false;
    existingProjectForClip.value = null;
    pendingClipToEdit.value = null;
    pendingFullProjectEdit.value = null;
    isFullProjectEditorOpen.value = false;
  }

  // Pause video when the clip build settings dialog opens
  function onBuildDialogOpen(open: boolean) {
    if (open && isPlaying.value) {
      togglePlayPause();
    }
    if (open && isPlayingSegments.value) {
      stopSegmentedPlayback();
    }
  }

  // Handle Publish Now action
  async function onPublishNow(clip: ClipWithVersion) {
    const skillEdit = await getCreatorSkillEdit(clip.id);
    if (skillEdit) {
      if (skillEdit.selectedVersion === 'edited') {
        const { creatorSkillPublishBlockers } = await import('@/services/creatorSkillReview');
        const blockers = creatorSkillPublishBlockers(skillEdit.playbookPackage, skillEdit.edited?.masterMd5);
        if (blockers.length) {
          showError('Reviewer fixes required', `The edited master has ${blockers.length} unresolved review item${blockers.length === 1 ? '' : 's'}. ${blockers[0]}`);
          return;
        }
      }
      let filePath = skillEdit.edited?.path;
      if (skillEdit.selectedVersion === 'raw') {
        try {
          filePath = await invoke<string>('get_editor_clip_extract_path', {
            projectId: `creator-skill-${skillEdit.detectionSessionId}`, clipId: skillEdit.clipId,
          });
          if (!skillEdit.rawClipMd5 || filePath === skillEdit.rawSource.path ||
              await invoke<string>('hash_creator_skill_file', { filePath }) !== skillEdit.rawClipMd5) {
            throw new Error('Raw clip could not be verified');
          }
        } catch {
          showError('Raw clip unavailable', 'Rebuild the clip before publishing.');
          return;
        }
      }
      if (!filePath) {
        showError('Clip version unavailable', `The selected ${skillEdit.selectedVersion === 'edited' ? 'Edited' : 'Raw'} file is not ready. Choose another version or retry the edit.`);
        return;
      }
      const { importMediaFiles } = await import('@/ai-video/analysis/media');
      const { items, failed } = await importMediaFiles([{ path: filePath }], []);
      if (!items.length) {
        showError('Clip version unavailable', failed[0]?.error || 'The selected clip file could not be opened.');
        return;
      }
      const { creatorSkillTikTokRestrictedSponsors } = await import('@/services/creatorSkillPlatformCut');
      skillPublishPath.value = filePath;
      skillPublishTitle.value = `${clip.name || 'Clip'} (${skillEdit.selectedVersion === 'edited' ? 'Edited' : 'Raw'})`;
      skillPublishAspectRatio.value = items[0].width > items[0].height ? '16:9' : '9:16';
      skillPublishThumbnail.value = skillEdit.selectedVersion === 'edited' ? clip.built_thumbnail_path || null : null;
      skillPublishExcludedPlatforms.value = creatorSkillTikTokRestrictedSponsors(skillEdit.playbookPackage).length ? ['tiktok'] : [];
      showSkillPublishDialog.value = true;
      return;
    }
    clipToPublish.value = clip;
    const { resolveClipPublishPath } = await import('@/utils/selfContainedClip');
    clipToPublishPath.value = resolveClipPublishPath(clip, currentVideo.value?.file_path || '');
    clipToPublishThumbnail.value = clip.built_thumbnail_path || null;
    showPublishWizard.value = true;
  }

  function onSkillPublishClose() {
    showSkillPublishDialog.value = false;
    skillPublishPath.value = '';
    skillPublishTitle.value = '';
    skillPublishThumbnail.value = null;
    skillPublishExcludedPlatforms.value = [];
  }

  // Handle Publish Wizard close
  function onPublishWizardClose() {
    showPublishWizard.value = false;
    clipToPublish.value = null;
    clipToPublishPath.value = '';
    clipToPublishThumbnail.value = null;
  }

  // Wait for a clip element to be present in the clips list (MediaPanel -> ClipsTab)
  async function waitForClipElement(clipId: string, attempts = 10, delayMs = 100): Promise<boolean> {
    for (let i = 0; i < attempts; i++) {
      await nextTick();
      if (mediaPanelRef.value?.hasClipElement?.(clipId)) {
        return true;
      }
      await new Promise((r) => setTimeout(r, delayMs));
    }
    return false;
  }

  // Function to scroll to and highlight a specific clip in both ClipsTab and Timeline
  async function scrollToAndSelectClip(clipId: string) {
    // Wait for DOM to update
    await nextTick();

    // Small delay to ensure components are fully mounted
    setTimeout(() => {
      // Find clip data for snapping playhead/timeline
      const clip = timelineClips.value.find((c) => c.id === clipId);
      const clipStart = clip?.start_time ?? clip?.startTime ?? clip?.segments?.[0]?.start_time ?? 0;

      // Clear any existing hover states first
      hoveredClipId.value = null;
      hoveredTimelineClipId.value = null;

      // Use another nextTick to ensure the clear has propagated
      nextTick(() => {
        // Scroll in MediaPanel/ClipsTab after the element exists
        waitForClipElement(clipId).then((found) => {
          if (found && mediaPanelRef.value) {
            mediaPanelRef.value.scrollClipIntoView(clipId);
          } else {
            console.warn('[ProjectWorkspaceDialog] Clip element not found for scroll:', clipId);
          }
        });

        // Reveal the clip in the timeline (makes it visible if hidden)
        if (timelineRef.value) {
          timelineRef.value.revealClip(clipId);
        }

        // Scroll in Timeline (after revealing, wait for DOM to update)
        nextTick(() => {
          scrollToClipInTimeline(clipId);
        });

        // Snap playhead to the clip start so the segment stays in view
        if (clipStart != null && !Number.isNaN(clipStart)) {
          seekToTime(clipStart);
        }

        // Set BOTH hover states to highlight the clip in both places
        // hoveredClipId highlights in ClipsTab, hoveredTimelineClipId highlights in Timeline
        hoveredClipId.value = clipId;
        hoveredTimelineClipId.value = clipId;
      });
    }, 300);
  }

  // Watch for dialog open/close
  watch(
    () => props.modelValue,
    async (newValue) => {
      if (newValue) {
        await loadVideos();
        await loadVideoForProject();
        // Load timeline clips when dialog opens
        if (props.project) {
          console.log(
            '[ProjectWorkspaceDialog] Opening workspace for project:',
            props.project.id,
            'parent_id:',
            props.project.parent_id
          );
          await loadTimelineClips(props.project.id);

          // Load creator profile and apply their default settings (watermark, etc.)
          await loadCreatorProfileSettings(props.project.id);

          // Load VOD preset config and apply aspect ratio
          // Check current project first, then fall back to parent project
          try {
            vodPresetConfig.value = await getProjectVodPresetConfig(props.project.id);
            console.log(
              '[ProjectWorkspaceDialog] VOD preset from project:',
              props.project.id,
              vodPresetConfig.value ? `found (${vodPresetConfig.value.targetAspectRatio})` : 'not found'
            );
            if (!vodPresetConfig.value && props.project.parent_id) {
              vodPresetConfig.value = await getProjectVodPresetConfig(props.project.parent_id);
              console.log(
                '[ProjectWorkspaceDialog] VOD preset from parent:',
                props.project.parent_id,
                vodPresetConfig.value ? `found (${vodPresetConfig.value.targetAspectRatio})` : 'not found'
              );
            }
            console.log('[ProjectWorkspaceDialog] Loaded VOD preset config:', vodPresetConfig.value);
            if (vodPresetConfig.value?.framingConfig) {
              console.log('[ProjectWorkspaceDialog] VOD preset has framing config:', {
                targetAspectRatio: vodPresetConfig.value.targetAspectRatio,
                regionsCount: vodPresetConfig.value.framingConfig.regions?.length || 0,
              });
            }
            if (vodPresetConfig.value?.targetAspectRatio) {
              const parts = vodPresetConfig.value.targetAspectRatio.split(':').map(Number);
              if (parts.length === 2 && parts[0] > 0 && parts[1] > 0) {
                selectedAspectRatio.value = { width: parts[0], height: parts[1] };
                console.log(
                  '[ProjectWorkspaceDialog] Applied VOD preset aspect ratio:',
                  vodPresetConfig.value.targetAspectRatio
                );
              }
            }
            // Apply focal point from framing regions so the preview crops to the right area
            if (vodPresetConfig.value?.framingConfig?.regions?.length) {
              const regions = vodPresetConfig.value.framingConfig.regions;
              // Compute bounding box center of all source regions
              let minX = 1,
                minY = 1,
                maxX = 0,
                maxY = 0;
              for (const r of regions) {
                minX = Math.min(minX, r.source.x);
                minY = Math.min(minY, r.source.y);
                maxX = Math.max(maxX, r.source.x + r.source.width);
                maxY = Math.max(maxY, r.source.y + r.source.height);
              }
              const focalX = (minX + maxX) / 2;
              const focalY = (minY + maxY) / 2;
              vodFocalPointOverride.value = { x: focalX, y: focalY };
            } else {
              vodFocalPointOverride.value = null;
            }
          } catch (e) {
            console.error('[ProjectWorkspaceDialog] Failed to load VOD preset config:', e);
            vodPresetConfig.value = null;
          } finally {
            applyWorkspacePlaybackSubtitleDefaults();
          }

          // Check if this project has active detection and restore state
          const detectionState = getDetectionState(props.project.id);
          if (detectionState && detectionState.isActive) {
            clipGenerationInProgress.value = true;
            frontendProgress.value = detectionState.progress;
            frontendStage.value = detectionState.stage;
            frontendMessage.value = detectionState.message;
            frontendError.value = detectionState.error;
          }

          // If an initial clip ID was provided, scroll to and select it
          if (props.initialClipId) {
            await scrollToAndSelectClip(props.initialClipId);

            // For self-contained clips (auto-detected livestream clips, manual clips),
            // also swap the Main Video to the clip's own MP4 so the timeline duration
            // matches the clip and the segment spans the full track. Without this, the
            // workspace stays on whichever raw_video was picked by `loadVideoForProject`
            // (usually the longest project file), which makes other clips' segments
            // render against a mismatched timeline.
            const initialClip = timelineClips.value.find((c: any) => c.id === props.initialClipId);
            const initialClipFile = initialClip?.file_path || initialClip?.filename;
            const isSelfContainedClip =
              initialClip?.session_prompt === 'Manual clip creation' ||
              (typeof initialClip?.session_prompt === 'string' && initialClip.session_prompt.includes('auto'));
            if (
              isSelfContainedClip &&
              !usesProjectSource(initialClip, currentVideo.value) &&
              typeof initialClipFile === 'string' &&
              initialClipFile.trim() !== '' &&
              currentFilePath.value !== initialClipFile
            ) {
              try {
                await loadVideoFromPath(initialClipFile);
                workspaceVideoTimeIsSourceAbsolute.value = false;
              } catch (err) {
                console.warn('[ProjectWorkspaceDialog] Failed to load initial clip MP4 as main video:', err);
              }
            }
          }
        }
      } else {
        // Reset video state when dialog closes
        resetVideoState();
        selectedClipId.value = null;
        selectedCreatorSkillEdit.value = null;
        timelineRef.value?.hideAllClips();
        showProgress.value = false;
        // Clear timeline clips
        timelineClips.value = [];
        allProjectClips.value = [];
        // Reset LOCAL clip generation state (global tracking persists)
        clipGenerationInProgress.value = false;
        // Reset frontend progress tracking
        frontendProgress.value = 0;
        frontendStage.value = '';
        frontendMessage.value = '';
        frontendError.value = '';
        // Reset backend progress tracking
        resetProgress();
        // Reset right panel tab
        rightPanelTab.value = 'clips';
        // Clear creator profile
        creatorProfile.value = null;
      }
    }
  );

  // Watch for project changes
  watch(
    () => props.project,
    async (newProject, oldProject) => {
      if (newProject && oldProject?.id !== newProject.id) {
        const newProjectId = newProject.id;
        console.log(
          '[ProjectWorkspaceDialog] Project changed from',
          oldProject?.id,
          'to',
          newProjectId,
          'parent_id:',
          newProject.parent_id
        );
        setProgressProjectId(newProjectId.toString());
      } else {
        setProgressProjectId(null);
      }

      // When switching projects, restore state from global tracking if available
      if (newProject && newProject.id !== oldProject?.id) {
        const detectionState = getDetectionState(newProject.id);
        if (detectionState && detectionState.isActive) {
          // Restore active detection state for this project
          clipGenerationInProgress.value = true;
          frontendProgress.value = detectionState.progress;
          frontendStage.value = detectionState.stage;
          frontendMessage.value = detectionState.message;
          frontendError.value = detectionState.error;
        } else {
          // No active detection - start with clean slate
          clipGenerationInProgress.value = false;
          frontendProgress.value = 0;
          frontendStage.value = '';
          frontendMessage.value = '';
          frontendError.value = '';
          resetProgress();
        }
      }
    }
  );

  // When switching projects while dialog is open, reload video, clips, and creator watermark defaults
  watch(
    () => props.project?.id,
    async (newProjectId, oldProjectId) => {
      if (!newProjectId) return;
      // Allow first load (oldProjectId undefined) or actual project change
      if (oldProjectId !== undefined && newProjectId === oldProjectId) return;

      // Skip full reload if dialog isn't open (but still load VOD preset config below)
      const shouldReloadAssets = props.modelValue;

      if (shouldReloadAssets) {
        // Reset local playback state
        resetVideoState();
        selectedClipId.value = null;
        selectedCreatorSkillEdit.value = null;
        timelineRef.value?.hideAllClips();
        timelineClips.value = [];
        allProjectClips.value = [];
        hoveredClipId.value = null;
        hoveredTimelineClipId.value = null;
        currentlyPlayingClipId.value = null;

        // Reload assets for the new project
        await loadVideos();
        await loadVideoForProject();
        await loadTimelineClips(newProjectId);
        await loadCreatorProfileSettings(newProjectId);
      }

      // Load VOD preset config and apply aspect ratio
      // Check current project first, then fall back to parent project
      try {
        console.log('[ProjectWorkspaceDialog] Loading VOD preset config for project:', newProjectId);
        vodPresetConfig.value = await getProjectVodPresetConfig(newProjectId);
        console.log(
          '[ProjectWorkspaceDialog] Project change - VOD preset result:',
          vodPresetConfig.value ? `found (${vodPresetConfig.value.targetAspectRatio})` : 'not found'
        );
        if (!vodPresetConfig.value && props.project?.parent_id) {
          console.log(
            '[ProjectWorkspaceDialog] No config for current project, trying parent:',
            props.project.parent_id
          );
          vodPresetConfig.value = await getProjectVodPresetConfig(props.project.parent_id);
          console.log(
            '[ProjectWorkspaceDialog] Project change - Parent VOD preset result:',
            vodPresetConfig.value ? `found (${vodPresetConfig.value.targetAspectRatio})` : 'not found'
          );
        }
        console.log('[ProjectWorkspaceDialog] Loaded VOD preset config:', vodPresetConfig.value);
        if (vodPresetConfig.value?.framingConfig) {
          console.log('[ProjectWorkspaceDialog] VOD preset has framing config:', {
            targetAspectRatio: vodPresetConfig.value.targetAspectRatio,
            regionsCount: vodPresetConfig.value.framingConfig.regions?.length || 0,
          });

          // Set default preview aspect ratio based on priority: 9:16 > 4:5 > first VOD ratio > 16:9
          const targetRatio = vodPresetConfig.value.targetAspectRatio;
          let defaultRatio = '16:9';

          if (targetRatio === '9:16') {
            defaultRatio = '9:16';
          } else if (targetRatio === '4:5') {
            defaultRatio = '4:5';
          } else if (targetRatio) {
            defaultRatio = targetRatio;
          }

          console.log('[ProjectWorkspaceDialog] Setting default preview aspect ratio:', defaultRatio);
          setPreviewAspectRatio(defaultRatio);
        } else {
          // No VOD preset, default to 16:9
          setPreviewAspectRatio('16:9');
        }
        // Apply focal point from framing regions
        if (vodPresetConfig.value?.framingConfig?.regions?.length) {
          const regions = vodPresetConfig.value.framingConfig.regions;
          let minX = 1,
            minY = 1,
            maxX = 0,
            maxY = 0;
          for (const r of regions) {
            minX = Math.min(minX, r.source.x);
            minY = Math.min(minY, r.source.y);
            maxX = Math.max(maxX, r.source.x + r.source.width);
            maxY = Math.max(maxY, r.source.y + r.source.height);
          }
          vodFocalPointOverride.value = { x: (minX + maxX) / 2, y: (minY + maxY) / 2 };
        } else {
          vodFocalPointOverride.value = null;
        }
      } catch (e) {
        console.error('[ProjectWorkspaceDialog] Failed to load VOD preset config:', e);
        vodPresetConfig.value = null;
      }
    },
    { immediate: true }
  );

  // Watch for dialog open to load VOD preset config
  watch(
    () => props.modelValue,
    async (isOpen) => {
      if (isOpen && props.project?.id) {
        // Load VOD preset config when dialog opens with a project
        try {
          console.log(
            '[ProjectWorkspaceDialog] Dialog opened, loading VOD preset config for project:',
            props.project.id
          );
          vodPresetConfig.value = await getProjectVodPresetConfig(props.project.id);
          if (!vodPresetConfig.value && props.project.parent_id) {
            console.log(
              '[ProjectWorkspaceDialog] No config for current project, trying parent:',
              props.project.parent_id
            );
            vodPresetConfig.value = await getProjectVodPresetConfig(props.project.parent_id);
          }
          console.log('[ProjectWorkspaceDialog] Loaded VOD preset config:', vodPresetConfig.value);
          if (vodPresetConfig.value?.framingConfig) {
            console.log('[ProjectWorkspaceDialog] VOD preset has framing config:', {
              targetAspectRatio: vodPresetConfig.value.targetAspectRatio,
              regionsCount: vodPresetConfig.value.framingConfig.regions?.length || 0,
            });

            // Set default preview aspect ratio based on priority: 9:16 > 4:5 > first VOD ratio > 16:9
            const targetRatio = vodPresetConfig.value.targetAspectRatio;
            let defaultRatio = '16:9';

            if (targetRatio === '9:16') {
              defaultRatio = '9:16';
            } else if (targetRatio === '4:5') {
              defaultRatio = '4:5';
            } else if (targetRatio) {
              defaultRatio = targetRatio;
            }

            console.log('[ProjectWorkspaceDialog] Setting default preview aspect ratio:', defaultRatio);
            setPreviewAspectRatio(defaultRatio);
          } else {
            // No VOD preset, default to 16:9
            setPreviewAspectRatio('16:9');
          }
        } catch (e) {
          console.error('[ProjectWorkspaceDialog] Failed to load VOD preset config on dialog open:', e);
          vodPresetConfig.value = null;
        }
      } else if (!isOpen) {
        // Disconnect progress socket when dialog closes
        setProgressProjectId(null);
      }
    }
  );

  // Watch global detection state for this project and sync to local state
  // This ensures UI updates when detection progresses (even if dialog was closed and reopened)
  watch(
    () => (props.project?.id ? getDetectionState(props.project.id) : null),
    (newState) => {
      if (!props.modelValue || !props.project) return; // Only sync when dialog is open

      if (newState && newState.isActive) {
        // Detection is active - sync state
        clipGenerationInProgress.value = true;
        frontendProgress.value = newState.progress;
        frontendStage.value = newState.stage;
        frontendMessage.value = newState.message;
        frontendError.value = newState.error;
      } else if (newState && !newState.isActive && clipGenerationInProgress.value) {
        // Detection just completed - update local state
        clipGenerationInProgress.value = false;
        frontendProgress.value = newState.progress;
        frontendStage.value = newState.stage;
        frontendMessage.value = newState.message;
        frontendError.value = newState.error;
      }
    },
    { deep: true }
  );

  // Watch for progress socket errors and show toasts
  watch(clipError, (newError) => {
    if (newError && clipGenerationInProgress.value) {
      const isCreditError = newError.toLowerCase().includes('insufficient credits');
      const message =
        newError.includes('No credits were charged') || isCreditError
          ? newError
          : `${newError}. No credits were charged.`;

      showError('Processing Error', message, 8000);
    }
  });

  // Watch for generation completion to trigger clips refresh
  watch([clipGenerationInProgress, clipProgress], async ([isInProgress, progress]) => {
    if (!isInProgress && progress === 100 && props.project) {
      // Trigger clips refresh with a longer delay to ensure all database operations are complete
      setTimeout(async () => {
        const refreshEvent = new CustomEvent('refresh-clips', {
          detail: { projectId: props.project!.id },
        });
        document.dispatchEvent(refreshEvent);

        // Also refresh Projects page to update clip counts
        const projectsRefreshEvent = new CustomEvent('refresh-clips-projects', {
          detail: { projectId: props.project!.id },
        });
        document.dispatchEvent(projectsRefreshEvent);

        // Also refresh timeline clips
        await loadTimelineClips(props.project!.id);

        // IMPORTANT: Reload transcript data for timeline tooltips
        // This fixes the issue where transcript tooltips don't show on first hover after clip detection
        if (timelineRef.value && timelineRef.value.loadTranscriptData) {
          await timelineRef.value.loadTranscriptData(props.project!.id);
        }
      }, 1500);
    }
  });

  // Guard flag to prevent the segmented-playback-ended watcher from clearing
  // currentlyPlayingClipId when stopSegmentedPlayback is called inside onPlayClip
  let skipPlaybackEndedClear = false;
  let skipPlaybackEndedClearTimeout: number | null = null;

  // Watch for segmented playback state changes
  watch([isPlayingSegments, segmentPlaybackEnded], ([isPlaying, ended]) => {
    if (!isPlaying && ended) {
      if (skipPlaybackEndedClear) {
        // Keep the guard flag active for 200ms to handle the setTimeout in stopSegmentedPlayback
        if (skipPlaybackEndedClearTimeout) {
          clearTimeout(skipPlaybackEndedClearTimeout);
        }
        skipPlaybackEndedClearTimeout = window.setTimeout(() => {
          skipPlaybackEndedClear = false;
          skipPlaybackEndedClearTimeout = null;
        }, 200);
        return;
      }
      // IMPORTANT: Do NOT clear currentlyPlayingClipId here!
      // We need to keep track of which clip is active so subtitle settings can be saved.
      // The clip ID will be updated when a new clip is played via onPlayClip.
      // currentlyPlayingClipId.value = null; // REMOVED - breaks subtitle settings persistence
    }
  });

  // Watch for dialog close to reset playback state
  watch(
    () => props.modelValue,
    (newValue) => {
      if (!newValue) {
        currentlyPlayingClipId.value = null;
        stopSegmentedPlayback();
        // Exit fullscreen if dialog closes while in fullscreen
        if (isFullscreen.value && document.fullscreenElement) {
          document.exitFullscreen().catch(() => {});
        }
        isFullscreen.value = false;
      }
    }
  );

  // Set up fullscreen change listener and keyboard shortcuts
  onMounted(() => {
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('keydown', handleKeydown);
  });

  onUnmounted(() => {
    document.removeEventListener('fullscreenchange', handleFullscreenChange);
    document.removeEventListener('keydown', handleKeydown);
    // Ensure we exit fullscreen on unmount
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
  });
</script>

<style scoped src="@/styles/projectWorkspace.css"></style>
