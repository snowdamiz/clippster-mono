import type { TourDefinition } from './types'

export const guides = {
  desktop_sidebar: {
    name: 'First clip',
    steps: [
      {
        id: 'make-your-first-clip',
        target: 'nav-projects',
        title: 'Make your first clip',
        body: 'A clip is a short piece of a longer video. Let’s turn one funny answer into a 15-second video using a practice recording.',
        hint: 'Practice recording · No credits, posts or real exports',
        scene: 'library',
        box: [10, 285, 212, 30]
      },
      {
        id: 'start-with-a-recording',
        target: 'nav-vods',
        title: 'Start with a recording',
        body: 'Have a link? Download Video brings a recording into your library. For this example, we already have a sample interview.',
        hint: 'Already have a file? Use Video Editor → Media',
        scene: 'library',
        box: [10, 126, 212, 30]
      },
      {
        id: 'choose-what-to-keep',
        title: 'Choose what to keep',
        body: 'Open the sample. Find the question at 01:10 and the laugh at 01:25. Keep both so the joke makes sense.',
        hint: '01:10 ━━━━━━━ 01:25   ·   15 sec',
        scene: 'library',
        box: [253, 191, 263, 271]
      },
      {
        id: 'find-the-finished-video',
        target: 'nav-clips',
        title: 'Find the finished video',
        body: 'While you edit, your choices live in a project. Building turns those choices into a video you can play here. Sharing is a separate step.',
        hint: 'Next lesson · Cut by hand',
        scene: 'built',
        box: [10, 378, 212, 30]
      }
    ]
  },
  page_creators: {
    name: 'My Creators',
    steps: [
      {
        id: 'save-a-channel-you-follow',
        target: 'tour-add-creator',
        title: 'Save a channel you follow',
        body: 'Add a streamer’s channel link here if you’ll clip them often. For a single recording, you can go straight to Download Video.',
        hint: 'Example · Weekly interview show',
        scene: 'creator',
        box: [1235, 49, 104, 28]
      },
      {
        id: 'keep-each-show-recognizable',
        target: 'tour-streamer-tab',
        title: 'Keep each show recognizable',
        body: 'A watermark is a small logo over the video. Save one with this creator, or use Global Branding to reuse the same look across shows.',
        hint: 'Check that the logo leaves faces clear',
        scene: 'creator',
        box: [253, 97, 229, 32]
      },
      {
        id: 'pick-when-to-capture',
        title: 'Pick when to capture',
        body: 'Watch opens a live stream. Rec records it. Auto looks for highlights while it’s live. For recordings posted later, look for VOD automation on eligible channels.',
        hint: 'Live now → Watch   ·   After upload → VOD automation',
        scene: 'creator',
        box: [253, 192, 263, 210]
      }
    ]
  },
  page_live_clip: {
    name: 'Live Streams',
    steps: [
      {
        id: 'follow-a-live-channel',
        target: 'tour-live-search',
        title: 'Follow a live channel',
        body: 'Paste a live stream link and choose Track. This adds a card so you can check the channel. You still choose whether to record.',
        hint: 'Offline? Try a past video in Download Video',
        scene: 'live',
        box: [253, 97, 603, 32]
      },
      {
        id: 'check-the-feed-first',
        target: 'tour-mock-watch',
        title: 'Check the feed first',
        body: 'Watch opens the player. Listen for the right speaker and check that the live picture is moving.',
        hint: 'Demo Streamer · No live connection',
        scene: 'live',
        box: [367, 245, 72, 24]
      },
      {
        id: 'save-the-stream',
        target: 'tour-mock-rec',
        title: 'Save the stream',
        body: 'Open Rec and review Record Settings before starting. Recording saves footage so you can choose moments later.',
        hint: 'Check available disk space first',
        scene: 'live',
        box: [463, 286, 61, 28]
      },
      {
        id: 'look-for-highlights-live',
        target: 'tour-mock-auto',
        title: 'Look for highlights live',
        body: 'A prompt tells AI what to look for. Choose one, check the session limit and cost, then decide whether to enable detection.',
        hint: 'Example · Look for audience questions',
        scene: 'live',
        box: [524, 286, 69, 28]
      }
    ]
  },
  page_vods: {
    name: 'Download Video',
    steps: [
      {
        id: 'find-a-past-recording',
        target: 'tour-vod-search',
        title: 'Find a past recording',
        body: 'A VOD is a video you can watch after a stream ends. Paste a video link you have permission to use, then choose Search.',
        hint: 'For X, use the post link',
        scene: 'vod',
        box: [253, 97, 603, 32]
      },
      {
        id: 'check-the-right-episode',
        title: 'Check the right episode',
        body: 'Compare the title, date and running time. If you see tabs, try Live Streams for replays or Videos for regular uploads.',
        hint: 'No results? Check the link opens on the platform',
        scene: 'vod',
        box: [252, 188, 262, 204]
      },
      {
        id: 'bring-it-into-video',
        title: 'Bring it into Video',
        body: 'Download the recording and wait for it to finish. Open Video in Library and look for the same title.',
        hint: 'Check any daily download limit, then open Video',
        scene: 'vod',
        box: [479, 352, 28, 28]
      }
    ]
  },
  page_projects: {
    name: 'Video library',
    steps: [
      {
        id: 'open-your-source',
        target: 'tour-mock-project',
        title: 'Open your source',
        body: 'The source is the full recording. A project keeps the moments you choose from it. Open the sample to pick a moment yourself.',
        hint: 'Practice interview · 12 min',
        scene: 'library',
        box: [253, 191, 263, 271]
      },
      {
        id: 'set-a-shared-crop-first',
        target: 'tour-mock-preedit',
        title: 'Set a shared crop first',
        body: 'If every clip needs the same framing, choose the visible area here before detection. Skip this if the speaker moves around.',
        hint: 'Crop = what stays inside the frame',
        scene: 'library',
        box: [266, 425, 110, 24]
      },
      {
        id: 'let-ai-suggest-moments',
        target: 'tour-mock-detect',
        title: 'Let AI suggest moments',
        body: 'Try detection when you don’t know where to start. Review the price first. Each result is a draft you can shorten or discard.',
        hint: 'Know the timestamp? Cut by hand',
        scene: 'library',
        box: [266, 395, 101, 24]
      },
      {
        id: 'find-a-spoken-line',
        target: 'tour-mock-transcribe',
        title: 'Find a spoken line',
        body: 'A transcript is the speech written out. Use Transcribe when you need the words. Read along and check names before using them as captions.',
        hint: 'Transcript → words   ·   Captions → words on screen',
        scene: 'library',
        box: [373, 395, 93, 24]
      }
    ]
  },
  page_video_editor: {
    name: 'Video Editor',
    steps: [
      {
        id: 'bring-in-one-video',
        target: 'tour-editor-media',
        title: 'Bring in one video',
        body: 'Open Media and choose + to import a file or pick a Built Clip. Media holds your ingredients until you add them to the edit.',
        hint: 'Try the practice interview',
        scene: 'editor',
        box: [9, 97, 32, 32]
      },
      {
        id: 'put-the-video-in-order',
        target: 'tour-editor-timeline',
        title: 'Put the video in order',
        body: 'Drag the video onto the timeline. Time runs left to right. Each row is a track that can hold video, sound or text.',
        hint: '00:00 ━━━━━━━ 00:15',
        scene: 'editor',
        box: [49, 624, 1310, 235]
      },
      {
        id: 'find-the-first-word',
        target: 'tour-editor-preview',
        title: 'Find the first word',
        body: 'Press Space to play and again to pause. The moving line below is the playhead. Drag it just before the first word you want to keep.',
        hint: 'The preview shows the frame at that line',
        scene: 'editor',
        box: [449, 167, 438, 280]
      },
      {
        id: 'remove-a-long-pause',
        title: 'Remove a long pause',
        body: 'Select the video. Split at the start of the pause and again at the end. Select only the middle piece and delete it.',
        hint: 'If a gap remains, slide the next piece left',
        scene: 'editor',
        box: [61, 637, 28, 28]
      },
      {
        id: 'check-the-join',
        target: 'tour-editor-properties',
        title: 'Check the join',
        body: 'Select a piece to see its settings here. Play from just before the cut. If a word sounds clipped, undo and leave more room.',
        hint: 'Listen with headphones',
        scene: 'editor',
        box: [1040, 90, 315, 280]
      },
      {
        id: 'save-a-playable-copy',
        target: 'tour-editor-export',
        title: 'Save a playable copy',
        body: 'Export combines the picture, sound and text into a video file. Review the settings and destination. Play the saved file before sharing.',
        hint: 'Check any daily export limit before confirming',
        scene: 'editor',
        box: [1271, 49, 76, 28]
      }
    ]
  },
  page_image_editor: {
    name: 'Image Editor',
    steps: [
      {
        id: 'make-a-thumbnail',
        target: 'tour-image-canvas',
        title: 'Make a thumbnail',
        body: 'A thumbnail is the cover people see before pressing play. You can design one by hand here. Choose a wide canvas for a regular YouTube video.',
        hint: 'Example · 16:9 landscape',
        scene: 'image',
        box: [88, 200, 752, 300]
      },
      {
        id: 'choose-a-clear-picture',
        target: 'tour-image-media',
        title: 'Choose a clear picture',
        body: 'Place a still from Clips or upload a photo. Put the face on one side so there’s room for a headline.',
        hint: 'Look for an expressive frame',
        scene: 'image',
        box: [1164, 89, 50, 35]
      },
      {
        id: 'add-a-short-headline',
        title: 'Add a short headline',
        body: 'Choose Type and add a few large words over a quiet part of the picture. Try light letters on a dark area.',
        hint: '“The final question”',
        scene: 'image',
        box: [9, 395, 28, 28]
      },
      {
        id: 'bring-the-title-forward',
        target: 'tour-image-layers',
        title: 'Bring the title forward',
        body: 'Think of layers as stacked sheets. If the picture covers the words, move the text layer above it. Select the text to change its properties.',
        hint: 'Top → Title   /   Bottom → Photo',
        scene: 'image',
        box: [1080, 448, 279, 411]
      },
      {
        id: 'check-it-at-phone-size',
        target: 'tour-image-export',
        title: 'Check it at phone size',
        body: 'Zoom out. Can you read the title and recognize the face? Export Image saves a copy when you’re ready.',
        hint: 'Reopen the image to check the edges',
        scene: 'image',
        box: [1206, 49, 113, 28]
      }
    ]
  },
  landing_org: {
    name: 'Organization dashboard',
    steps: [
      {
        id: 'set-up-a-team-handoff',
        target: 'nav-hub',
        title: 'Set up a team handoff',
        body: 'An organization lets several people work on the same content. Start with one person who will review a clip.',
        hint: 'Check you’re in the right organization'
      },
      {
        id: 'choose-who-can-help',
        target: 'nav-members',
        title: 'Choose who can help',
        body: 'Check available seats and the person’s role before inviting them. If they need AI tools, check their credit allocation too.',
        hint: 'No invite access? Ask an owner'
      },
      {
        id: 'give-the-team-a-consistent-look',
        target: 'nav-creators',
        title: 'Give the team a consistent look',
        body: 'Assign the right creator profile. In Assets, check which logo or opening video belongs to this show.',
        hint: 'Example · Interview series'
      },
      {
        id: 'hand-off-a-finished-clip',
        target: 'nav-shared',
        title: 'Hand off a finished clip',
        body: 'Preview the shared video and use Messages to tell the reviewer what to check. Ask them to confirm the speaker’s name.',
        hint: 'Sharing with teammates keeps the review internal'
      },
      {
        id: 'check-publishing-access',
        target: 'nav-social',
        title: 'Check publishing access',
        body: 'Confirm which team account is connected and who can publish to it. After publishing, use Posts to check the result.',
        hint: 'Replay this guide from Settings'
      }
    ]
  },
  manual_clip: {
    name: 'Cut by hand',
    steps: [
      {
        id: 'pick-one-complete-thought',
        title: 'Pick one complete thought',
        body: 'When Add clip is available, play until you hear a good question. Pause and choose Add clip before dragging. Leave room before the first word.',
        hint: 'If dragging zooms in, check that clip mode is on',
        scene: 'work',
        box: [1266, 95, 81, 24]
      },
      {
        id: 'mark-the-moment',
        title: 'Mark the moment',
        body: 'Drag from the question at 01:10 to the end of the laugh at 01:25. Release to check the selected time range.',
        hint: '01:10 ━━━━━━━ 01:25   ·   15 sec',
        scene: 'work',
        box: [309, 730, 450, 64]
      },
      {
        id: 'name-this-draft',
        title: 'Name this draft',
        body: 'Choose Create new clip and call it “Final question”. A segment is one stretch of footage. Add segment to clip joins another stretch to an existing draft.',
        hint: 'Keep this first example to one segment',
        scene: 'create',
        box: [460, 410, 440, 32]
      },
      {
        id: 'listen-to-both-ends',
        title: 'Listen to both ends',
        body: 'Play the draft. Can you hear the whole question and the laugh? Adjust the range if it starts mid-word or cuts the answer short.',
        hint: 'Next → Build a video',
        scene: 'work',
        box: [1055, 140, 290, 215]
      }
    ]
  },
  detection: {
    name: 'Detection & Clippster Skill',
    steps: [
      {
        id: 'describe-a-good-moment',
        target: 'detection-prompt',
        title: 'Describe a good moment',
        body: 'A prompt is an instruction for AI. Pick one that fits your footage. For an interview, look for a complete question and a surprising answer.',
        hint: 'Custom instructions live in Prompts where available',
        scene: 'detect',
        box: [460, 216, 440, 58]
      },
      {
        id: 'compare-the-estimate',
        target: 'detection-enhanced',
        title: 'Compare the estimate',
        body: 'Start with standard detection. If you turn on Enhanced detection, compare the new total below before deciding.',
        hint: 'Enhanced alone · 2× standard',
        scene: 'detect',
        box: [460, 289, 440, 61]
      },
      {
        id: 'decide-who-makes-the-first-edit',
        target: 'detection-skill',
        title: 'Decide who makes the first edit',
        body: 'Skill pre-edits each suggestion. Review what’s sent to the AI editor, including transcript, preferences and selected intro or outro files. Check the audio review notice too.',
        hint: 'Skill alone · 3×   /   With Enhanced · 5× total',
        scene: 'detect',
        box: [460, 411, 440, 96]
      },
      {
        id: 'check-the-whole-price',
        target: 'detection-total',
        title: 'Check the whole price',
        body: 'Credits pay for processing. Read the total for this run and cancel if it’s more than you want to spend. After a run, watch each draft before building.',
        hint: 'Practice ends before confirmation',
        scene: 'detect',
        box: [469, 583, 420, 29]
      }
    ]
  },
  build: {
    name: 'Build a video',
    steps: [
      {
        id: 'check-what-viewers-will-read',
        title: 'Check what viewers will read',
        body: 'Play the clip with subtitles. Compare the words to the sound, especially names. Fix mistakes in the subtitle editor before continuing.',
        hint: 'Try watching once with the sound off',
        scene: 'subtitles',
        box: [349, 345, 317, 20]
      },
      {
        id: 'choose-where-it-should-fit',
        title: 'Choose where it should fit',
        body: 'Choose the destination you’re designing for. A phone held upright often needs a tall 9:16 picture. A wide 16:9 picture fits a landscape screen.',
        hint: '9:16 means 9 units wide by 16 high',
        scene: 'platforms',
        box: [290, 334, 186, 144]
      },
      {
        id: 'keep-the-speaker-in-view',
        title: 'Keep the speaker in view',
        body: 'Adjust which part of the wide picture fits inside the tall frame. Scrub through the whole answer to check moving faces and subtitles.',
        hint: 'Check the first, middle and last frames',
        scene: 'framing',
        box: [314, 406, 145, 20]
      },
      {
        id: 'choose-the-finished-file-settings',
        title: 'Choose the finished file settings',
        body: 'Keep the suggested settings for your first build. Check the preview and skip optional add-ons unless you need them.',
        hint: 'Build combines your edits into a video',
        scene: 'export',
        box: [307, 347, 152, 20]
      },
      {
        id: 'watch-the-finished-result',
        title: 'Watch the finished result',
        body: 'For a local copy, use the build-only path. Avoid any action labeled Publish. Once processing finishes, open Built Clips and play the result.',
        hint: 'Check any build limit and watch the result before sharing',
        scene: 'built',
        box: [252, 157, 260, 200]
      }
    ]
  },
  publish: {
    name: 'Publishing & Calendar',
    steps: [
      {
        id: 'check-your-destination',
        title: 'Check your destination',
        body: 'Pick the platform and read the account handle. If the account is disconnected, reconnect it before going further.',
        hint: 'Double-check personal vs team accounts',
        scene: 'pub',
        box: [380, 430, 600, 62]
      },
      {
        id: 'write-the-post',
        title: 'Write the post',
        body: 'Add a short description of the moment. This is the text beside the video. Subtitles are the words inside the video.',
        hint: 'Example · “What would you ask next?”',
        scene: 'pub',
        box: [380, 528, 600, 78]
      },
      {
        id: 'choose-when-it-goes-out',
        title: 'Choose when it goes out',
        body: 'For a later post, open Calendar and drag the finished clip to a date. Check the time and account in the scheduling dialog.',
        hint: 'For an immediate post, stay in Publish',
        scene: 'cal',
        box: [10, 727, 212, 30]
      },
      {
        id: 'review-before-committing',
        title: 'Review before committing',
        body: 'Check the date, time zone and final preview. Confirm only when you want it to go live. Look for the scheduled entry before trying again.',
        hint: 'This guide never schedules or publishes',
        scene: 'schedule',
        box: [380, 387, 600, 57]
      }
    ]
  },
  automation: {
    name: 'VOD automation',
    steps: [
      {
        id: 'watch-for-future-recordings',
        title: 'Watch for future recordings',
        body: 'Choose the channel whose new recordings you want saved. Leave Download the latest VOD now off to begin with the next upload.',
        hint: 'VOD = a recording available after a stream',
        scene: 'creator',
        box: [446, 302, 55, 28]
      },
      {
        id: 'choose-what-happens-next',
        title: 'Choose what happens next',
        body: 'Leave this off to download only. Turn it on if you want AI to look for moments on each new recording. Choose a prompt that fits the show.',
        hint: 'Detection can spend credits repeatedly',
        scene: 'auto',
        box: [460, 308, 440, 60]
      },
      {
        id: 'limit-how-much-gets-scanned',
        title: 'Limit how much gets scanned',
        body: 'If the interview starts right away, choose First and enter the minutes to scan. Choose Last for the closing segment.',
        hint: 'Example · First 30 minutes',
        scene: 'auto',
        box: [460, 481, 120, 32]
      },
      {
        id: 'check-the-limit',
        title: 'Check the limit',
        body: 'For Entire VOD, use Auto-stop detection to cap the hours scanned. Read the maximum for one upload. Several uploads can each use that amount.',
        hint: 'Check the personal credit estimate',
        scene: 'full',
        box: [462, 598, 435, 60]
      },
      {
        id: 'keep-checks-running',
        title: 'Keep checks running',
        body: 'Clippster can be minimized. Checks pause when you quit or your computer sleeps. After enabling, use Pause on the creator card to stop future checks.',
        hint: 'Practice ends before enabling',
        scene: 'full',
        box: [743, 789, 157, 32]
      }
    ]
  },
  multicam: {
    name: 'Multicam',
    steps: [
      {
        id: 'pick-two-views-of-one-event',
        title: 'Pick two views of one event',
        body: 'Import two recordings of the same interview in Media. Select both here. One might show the host and the other the guest.',
        hint: 'Supports 2–16 angles',
        scene: 'multi',
        box: [13, 83, 231, 132]
      },
      {
        id: 'line-up-the-same-sound',
        title: 'Line up the same sound',
        body: 'If both cameras heard the same sound, match their waveforms. These are pictures of sound over time. Check that a clap happens together in both views.',
        hint: 'If matching fails, adjust the time offset manually',
        scene: 'multi',
        box: [1148, 363, 199, 36]
      },
      {
        id: 'keep-one-steady-voice',
        title: 'Keep one steady voice',
        body: 'Choose the clearest microphone as master to keep it playing when the picture changes. Audio follows video switches the sound too.',
        hint: 'Listen for sudden volume changes',
        scene: 'multi',
        box: [13, 219, 231, 73]
      },
      {
        id: 'make-one-editable-timeline',
        title: 'Make one editable timeline',
        body: 'A sequence puts the synchronized angles on one timeline. Create it, then pause where the guest starts answering.',
        hint: 'Check lip movement against the sound',
        scene: 'multi',
        box: [13, 334, 231, 34]
      },
      {
        id: 'switch-to-the-guest',
        title: 'Switch to the guest',
        body: 'Choose Cut at playhead and click the guest’s camera. Replay from before the switch. Replace current shot changes the whole shot instead.',
        hint: 'A shot lasts from one cut to the next',
        scene: 'multi',
        box: [580, 319, 211, 34]
      }
    ]
  },
  director: {
    name: 'AI Director',
    steps: [
      {
        id: 'suggest-when-to-switch',
        title: 'Suggest when to switch',
        body: 'AI Director looks at face movement and audio levels locally. It can suggest showing the person who’s speaking.',
        hint: 'Start with synchronized cameras',
        scene: 'director',
        box: [1248, 37, 112, 35]
      },
      {
        id: 'match-voices-to-cameras',
        title: 'Match voices to cameras',
        body: 'If you recorded separate microphones, pair each person’s microphone with their view. Shared room sound can confuse the suggestions.',
        hint: 'Camera 1 → Host mic   /   Camera 2 → Guest mic',
        scene: 'director',
        box: [1148, 425, 199, 26]
      },
      {
        id: 'check-the-proposed-shots',
        title: 'Check the proposed shots',
        body: 'Run analysis and inspect the proposed switches. Look for distracting cuts during laughter or when people talk over each other.',
        hint: 'Check the shot count before applying',
        scene: 'director',
        box: [1148, 543, 199, 34]
      },
      {
        id: 'review-the-conversation',
        title: 'Review the conversation',
        body: 'Apply the proposed shots only when ready. Play the sequence, then replace any shot that shows the wrong speaker.',
        hint: 'Keep the best reaction even if someone else is talking',
        scene: 'director',
        box: [1148, 593, 199, 36]
      }
    ]
  },
  recording: {
    name: 'Recording Studio',
    steps: [
      {
        id: 'decide-what-to-show',
        title: 'Decide what to show',
        body: 'Choose camera for a talking head, screen for a demonstration, or both if viewers need to see your reactions.',
        hint: 'Creator subscribers can also bring in a saved stream overlay.',
        scene: 'studio',
        box: [1206, 47, 133, 32]
      },
      {
        id: 'check-what-viewers-will-see',
        title: 'Check what viewers will see',
        body: 'Check the selected screen and microphone. Say a sentence at your normal volume. If the preview is blank, check device access.',
        hint: 'Make a five-second test before recording the full take.',
        scene: 'record',
        box: [580, 270, 360, 240]
      },
      {
        id: 'review-the-test',
        title: 'Review the test',
        body: 'Stop the test recording and play it back. If the voice is clear and everything fits, record the full take. Open it in the editor to trim the beginning.',
        hint: 'Practice does not access devices',
        scene: 'studio',
        box: [453, 163, 24, 24]
      }
    ]
  },
  ai_video: {
    name: 'AI Video Editor',
    steps: [
      {
        id: 'check-your-starting-balance',
        title: 'Check your starting balance',
        body: 'Basic, Starter, Creator and Pro can open this editor. Starting a new plan requires enough credits for a build. Planning itself doesn’t deduct credits.',
        hint: 'Example · A 10-credit build needs at least 10 available',
        scene: 'videoHome',
        box: [1221, 47, 118, 32]
      },
      {
        id: 'describe-the-result',
        title: 'Describe the result',
        body: 'Tell the chat who will watch, how long the video should be and what to show last. Read the plan and ask for changes before building.',
        hint: '“Make the intro 15 seconds. End on the guest.”',
        scene: 'aiv',
        box: [14, 776, 293, 36]
      },
      {
        id: 'review-the-price-before-building',
        title: 'Review the price before building',
        body: 'The button shows the current build price. A reference video can add an analysis charge. Revisions after a build can also cost credits.',
        hint: 'This preview doesn’t spend credits',
        scene: 'aiv',
        box: [13, 735, 295, 32]
      },
      {
        id: 'check-the-finished-draft',
        title: 'Check the finished draft',
        body: 'Export becomes available after the video is built. Watch the full result and check names, timing and sound before saving a playable file.',
        hint: 'Play the saved file before sharing',
        scene: 'aiv',
        box: [1271, 49, 76, 28]
      }
    ]
  },
  ai_image: {
    name: 'AI Image Creator',
    steps: [
      {
        id: 'start-an-image-project',
        title: 'Start an image project',
        body: 'Choose New project to create artwork in chat. You can return to the project to revise it later.',
        hint: 'Included with Creator and Pro',
        scene: 'aiHome',
        box: [1221, 47, 118, 32]
      },
      {
        id: 'choose-image-for-artwork',
        title: 'Choose Image for artwork',
        body: 'Choose Image and give the project a name. Creating and revising images here uses no credits. Thumbnail has a separate workflow and pricing.',
        hint: 'Example · Friday Live',
        scene: 'imgType',
        box: [460, 384, 216, 82]
      },
      {
        id: 'describe-your-picture',
        title: 'Describe your picture',
        body: 'Name the subject and the setting. Leave empty space if you’ll add a headline in the Image Editor.',
        hint: '“Studio interview with a microphone. Leave room for a headline.”',
        scene: 'aii',
        box: [13, 775, 375, 72]
      },
      {
        id: 'review-your-idea',
        title: 'Review your idea',
        body: 'Check the description, then choose Create image. Look for clear faces, a readable subject and room for the title.',
        hint: 'No credits used for this creation',
        scene: 'aii',
        box: [13, 735, 375, 32]
      },
      {
        id: 'refine-one-thing',
        title: 'Refine one thing',
        body: 'Tell the chat what to keep and what to change. Review the new instruction before choosing Apply changes.',
        hint: '“Keep the speaker. Make the background darker.”',
        scene: 'revision',
        box: [13, 775, 375, 72]
      }
    ]
  },
  prompts: {
    name: 'Prompts',
    steps: [
      {
        id: 'save-a-reusable-instruction',
        title: 'Save a reusable instruction',
        body: 'A prompt tells detection which moments matter. Use New prompt for your own version. System prompts are read-only.',
        hint: 'Example name · Complete answers',
        scene: 'prompt',
        box: [380, 249, 600, 32]
      },
      {
        id: 'say-what-to-keep',
        title: 'Say what to keep',
        body: 'Describe the moment and where it should end. Include one thing to avoid.',
        hint: '“Keep the question and the full answer. Skip introductions.”',
        scene: 'prompt',
        box: [380, 321, 600, 260]
      },
      {
        id: 'try-it-on-familiar-footage',
        target: 'detection-prompt',
        title: 'Try it on familiar footage',
        body: 'Save the prompt and choose it next time you set up detection. Compare the suggestions with a moment you already know.',
        hint: 'Check the quoted credits before running',
        scene: 'detect',
        box: [460, 216, 440, 58]
      }
    ]
  },
  audio: {
    name: 'Audio & assets',
    steps: [
      {
        id: 'find-audio-you-can-use',
        title: 'Find audio you can use',
        body: 'Paste a YouTube link for audio you have permission to use. Choose Search and check the title before downloading.',
        hint: 'Example · Your own interview recording',
        scene: 'audio',
        box: [278, 98, 494, 30]
      },
      {
        id: 'find-the-saved-sound',
        title: 'Find the saved sound',
        body: 'Open Audio in Library. Listen to the file before adding it through Media in Video Editor.',
        hint: 'Keep background sound below speech',
        scene: 'audio',
        box: [10, 316, 212, 30]
      },
      {
        id: 'recognize-reusable-branding',
        title: 'Recognize reusable branding',
        body: 'An intro plays at the beginning. An outro plays at the end. A watermark sits on the picture. Preview the right creator’s assets before using them.',
        hint: 'Check team ownership labels',
        scene: 'audio',
        box: [10, 665, 212, 30]
      }
    ]
  },
  campaigns: {
    name: 'Campaigns',
    steps: [
      {
        id: 'read-the-assignment',
        title: 'Read the assignment',
        body: 'A campaign asks people to make clips around a specific brief. Open one and check the creator, platforms and deadline before editing.',
        hint: 'Keep the requirements handy',
        scene: 'campaign',
        box: [10, 219, 212, 30]
      },
      {
        id: 'check-whether-you-can-join',
        title: 'Check whether you can join',
        body: 'Open to all and Application required have different steps. If approval is needed, check your status before preparing posts.',
        hint: 'An application does not guarantee a place',
        scene: 'campaign',
        box: [270, 262, 51, 20]
      },
      {
        id: 'check-before-posting',
        title: 'Check before posting',
        body: 'Compare the finished video with the brief. Check any required tags, branding and submission instructions before sharing a link.',
        hint: 'Use Messages if a requirement is unclear',
        scene: 'campaign',
        box: [270, 282, 1052, 20]
      }
    ]
  },
  clipper_profile: {
    name: 'Clipper profile',
    steps: [
      {
        id: 'choose-a-recognizable-name',
        title: 'Choose a recognizable name',
        body: 'Use a name a creator would recognize from your work. Check spelling before moving on.',
        hint: 'Example · Sam Edits',
        scene: 'profile0',
        box: [460, 383, 440, 55]
      },
      {
        id: 'make-it-readable-when-small',
        title: 'Make it readable when small',
        body: 'Use a clear photo or simple logo. Check that the edges still look right in the small preview.',
        hint: 'Avoid tiny lettering',
        scene: 'profile1',
        box: [540, 433, 123, 28]
      },
      {
        id: 'say-what-you-can-do',
        title: 'Say what you can do',
        body: 'New to clipping? Describe what you enjoy making and when you’re available. You can be specific without claiming past clients.',
        hint: '“I make short gaming highlights on weekends.”',
        scene: 'profile2',
        box: [460, 348, 440, 78]
      },
      {
        id: 'pick-your-strongest-topics',
        title: 'Pick your strongest topics',
        body: 'Select the kinds of content you understand best. Knowing when a key play happens is useful even while you learn editing.',
        hint: 'Example · Gaming',
        scene: 'profile3',
        box: [460, 398, 260, 54]
      },
      {
        id: 'describe-where-you-work',
        title: 'Describe where you work',
        body: 'Choose platforms you use and languages you can confidently review for speech and captions.',
        hint: 'Check names and spelling',
        scene: 'profile4',
        box: [460, 398, 285, 55]
      },
      {
        id: 'read-it-as-a-creator-would',
        title: 'Read it as a creator would',
        body: 'Check what someone looking for a clipper will see. Go back to correct anything before choosing to publish your profile.',
        hint: 'Preview only · No profile changes',
        scene: 'profile5',
        box: [488, 385, 368, 20]
      }
    ]
  },
  team_shortcuts: {
    name: 'Team shortcuts',
    steps: [
      {
        id: 'find-a-collaborator',
        target: 'nav-clippers',
        title: 'Find a collaborator',
        body: 'Look for a clipper whose skills fit the show. Read their profile before contacting them.',
        hint: 'Organization web · Check the right team first'
      },
      {
        id: 'check-a-published-post',
        target: 'nav-posts',
        title: 'Check a published post',
        body: 'Find the post and check its platform and date. Views count plays, while likes and comments show how people responded.',
        hint: 'Organization web · Compare similar time periods'
      },
      {
        id: 'check-shared-credits',
        target: 'nav-billing',
        title: 'Check shared credits',
        body: 'Inspect the team balance and member allocations before requesting more credits. A member may have a different limit from the team.',
        hint: 'Organization web · Authorized roles only'
      },
      {
        id: 'review-team-defaults',
        target: 'nav-settings',
        title: 'Review team defaults',
        body: 'Check the organization name and member restrictions. Review who will be affected before changing a shared default.',
        hint: 'Organization web · Replay the tour here'
      }
    ]
  },
  shortcuts: {
    name: 'Desktop shortcuts',
    steps: [
      {
        id: 'ask-for-help',
        target: 'nav-messages',
        title: 'Ask for help',
        body: 'Open the support conversation and describe what you expected and what happened. Leave out passwords and private links.',
        hint: 'Example · “My download finished. Where is the recording?”',
        scene: 'audio',
        box: [10, 188, 212, 30]
      },
      {
        id: 'replay-a-guide',
        target: 'nav-profile-menu',
        title: 'Replay a guide',
        body: 'Open Account Settings and look for App tours. Pick the task you want to practice again.',
        hint: 'Your work stays where you left it during practice.',
        scene: 'library',
        box: [0, 808, 232, 52]
      }
    ]
  },
  overlay_first: {
    name: 'Overlay Creator · First project',
    steps: [
      {
        id: 'what-is-an-overlay',
        target: 'nav-overlay-creator',
        title: 'What is an overlay?',
        body: 'An overlay is artwork that sits on top of your video. Think of a camera border with your name underneath. The opening in the middle lets viewers see you.',
        hint: 'Included with Creator and Pro · No credits used',
        scene: 'ovProjects',
        box: [10, 568, 212, 30]
      },
      {
        id: 'give-the-show-a-home',
        title: 'Give the show a home',
        body: 'Choose New project and name it Friday Live. A project holds the layouts you’ll switch between during a stream. Each layout is called a scene.',
        hint: 'One project can hold several scenes',
        scene: 'ovProjects',
        box: [1221, 47, 118, 32]
      },
      {
        id: 'start-with-a-ready-made-layout',
        title: 'Start with a ready-made layout',
        body: 'Choose Design kits to see matching scenes. Blank starts with an empty canvas. Create with AI lets you describe an idea in chat.',
        hint: 'For this walkthrough, choose Design kits',
        scene: 'ovStart',
        box: [841, 296, 289, 177]
      },
      {
        id: 'find-a-moving-design',
        title: 'Find a moving design',
        body: 'Choose Animated to narrow the gallery to five kits with motion. For a still design, try a category like Podcast or Interview.',
        hint: '25 built-in kits · Nine scenes per kit',
        scene: 'ovGallery',
        box: [532, 152, 81, 33]
      },
      {
        id: 'try-the-silk-kit',
        title: 'Try the Silk kit',
        body: 'Select Silk to load its scenes. The rectangles in the preview show where your video can appear. You’ll connect the camera later.',
        hint: 'The kit contains artwork, not camera footage',
        scene: 'ovGallery',
        box: [64, 199, 397, 291]
      },
      {
        id: 'choose-a-scene-for-one-speaker',
        title: 'Choose a scene for one speaker',
        body: 'Select Solo in the strip below the canvas. The checkerboard marks transparent space. Your camera will show through it when you add the overlay in Recording Studio.',
        hint: 'Use Split view when you have two sources',
        scene: 'ovBase',
        box: [396, 752, 109, 88]
      },
      {
        id: 'keep-your-design',
        title: 'Keep your design',
        body: 'Choose Save project and look for Saved beside the project name. You can reopen Friday Live from Overlay Creator to make changes.',
        hint: 'Saving keeps the design editable',
        scene: 'ovBase',
        box: [351, 49, 28, 28]
      }
    ]
  },
  overlay_blank: {
    name: 'Overlay Creator · Start from scratch',
    steps: [
      {
        id: 'start-with-an-empty-picture',
        title: 'Start with an empty picture',
        body: 'Choose Blank if you only need a logo or a name. Imagine looking through a clear sheet. Whatever you draw on it will cover that part of the video.',
        hint: 'The canvas is 1920 × 1080',
        scene: 'ovStart',
        box: [230, 296, 289, 177]
      },
      {
        id: 'leave-room-for-a-video',
        title: 'Leave room for a video',
        body: 'Choose + Frame to make an opening for video. Drag it into place, then use the handles at the edges to resize it.',
        hint: 'A shape with a solid fill can cover your camera',
        scene: 'ovBlank',
        box: [161, 204, 100, 32]
      },
      {
        id: 'add-a-name',
        title: 'Add a name',
        body: 'Choose + Text. Select the new layer and replace the sample words in Properties. Keep the name away from where the speaker’s face will be.',
        hint: 'Example · Sam, host',
        scene: 'ovBlank',
        box: [54, 204, 100, 32]
      },
      {
        id: 'place-your-own-logo',
        title: 'Place your own logo',
        body: 'Import a PNG, JPEG or WebP file. A PNG with transparency lets the video show around the logo. Check the corners for an unwanted white box.',
        hint: 'Use an image under 8 MB',
        scene: 'ovBlank',
        box: [54, 322, 206, 32]
      },
      {
        id: 'draw-a-custom-shape',
        title: 'Draw a custom shape',
        body: 'Choose + Pen and click several points around the shape you want. Press Enter to finish. Press Escape if you need to start again.',
        hint: 'Try a triangle with three clicks',
        scene: 'ovBlank',
        box: [161, 282, 100, 32]
      }
    ]
  },
  overlay_layers: {
    name: 'Overlay Creator · Layers and styling',
    steps: [
      {
        id: 'choose-one-piece-to-edit',
        title: 'Choose one piece to edit',
        body: 'Each row is a layer, like a sheet of artwork. The top row sits in front. Select Webcam to edit just that frame, or drag a row to change the order.',
        hint: 'If text disappears, move it above the shape',
        scene: 'ovBase',
        box: [54, 204, 206, 36]
      },
      {
        id: 'name-the-layer-for-yourself',
        title: 'Name the layer for yourself',
        body: 'The first field names this row in Layers. Use a name you’ll recognize later. The words shown on the artwork are in the field below.',
        hint: 'Layer name → Host camera',
        scene: 'ovLayer',
        box: [1086, 432, 260, 30]
      },
      {
        id: 'set-the-name-viewers-see',
        title: 'Set the name viewers see',
        body: 'Open Text and replace @NOVA with your own handle. This updates the shared signature across the pack. Use Add text layer for a caption that belongs only to this scene.',
        hint: 'Check two scenes after changing the handle',
        scene: 'ovText',
        box: [53, 137, 209, 56]
      },
      {
        id: 'add-a-camera-opening',
        title: 'Add a camera opening',
        body: 'Open Frames and choose Webcam. A frame is a border with a transparent middle. Drag the new frame away from anything you need viewers to read.',
        hint: 'Chat and Alert bar are artwork too',
        scene: 'ovFrames',
        box: [54, 162, 206, 32]
      },
      {
        id: 'find-what-s-covering-the-video',
        title: 'Find what’s covering the video',
        body: 'Use the eye to hide a layer temporarily. If the picture reappears, you’ve found the layer blocking it. Turn it back on after adjusting its position.',
        hint: 'Hidden frames won’t appear in Studio’s frame list',
        scene: 'ovBase',
        box: [225, 208, 28, 28]
      },
      {
        id: 'keep-the-frame-in-place',
        title: 'Keep the frame in place',
        body: 'Lock the frame once it fits. That protects it while you move other pieces. Unlock it before changing it again.',
        hint: 'Use Undo to reverse the last edit',
        scene: 'ovBase',
        box: [191, 208, 28, 28]
      }
    ]
  },
  overlay_scenes: {
    name: 'Overlay Creator · Scenes and kits',
    steps: [
      {
        id: 'keep-a-second-layout',
        title: 'Keep a second layout',
        body: 'Under Scene, choose Duplicate to copy the whole layout. Use this when you need another version of the same setup, such as a second host.',
        hint: 'Duplicate in Layer copies just one object',
        scene: 'ovBase',
        box: [1086, 684, 126, 24]
      },
      {
        id: 'give-the-copy-a-clear-name',
        title: 'Give the copy a clear name',
        body: 'Rename Solo copy to Guest intro. The new name helps you find the right scene in the strip and in Recording Studio.',
        hint: 'Use names you can recognize while live',
        scene: 'ovScene',
        box: [1086, 646, 260, 30]
      },
      {
        id: 'check-which-scenes-will-change',
        title: 'Check which scenes will change',
        body: 'Leave This scene selected for a one-off background. Choose All scenes only if the background change should carry across the project.',
        hint: 'This selector controls background edits',
        scene: 'ovLook',
        box: [1216, 190, 130, 32]
      },
      {
        id: 'leave-space-for-your-footage',
        title: 'Leave space for your footage',
        body: 'Choose Transparent to see the video behind the artwork. Solid, Gradient and Image can cover your footage. Check the preview after changing the background.',
        hint: 'The checkerboard means see-through',
        scene: 'ovLook',
        box: [1086, 230, 260, 48]
      },
      {
        id: 'reuse-a-design-in-another-show',
        title: 'Reuse a design in another show',
        body: 'Choose Save as kit to create an independent template with your scenes, images, layers and motion. Save the working project separately too.',
        hint: 'Example kit name · Interview layout',
        scene: 'ovBase',
        box: [843, 47, 105, 32]
      },
      {
        id: 'find-a-saved-template',
        title: 'Find a saved template',
        body: 'Open Design kits and choose My kits. Pick a saved design to start from it. If the list is empty, save a kit from a project first.',
        hint: 'Projects and reusable kits are listed separately',
        scene: 'ovGallery',
        box: [619, 152, 67, 33]
      },
      {
        id: 'keep-your-existing-layout',
        title: 'Keep your existing layout',
        body: 'When choosing a built-in kit on a populated project, Style only changes the look and motion while keeping the scenes. Replace scenes swaps the entire set.',
        hint: 'Choose Cancel if you’re unsure',
        scene: 'ovReplace',
        box: [1095, 185, 83, 32]
      }
    ]
  },
  overlay_motion: {
    name: 'Overlay Creator · Motion',
    steps: [
      {
        id: 'turn-on-movement',
        title: 'Turn on movement',
        body: 'Animated lets the design move over a repeating ten-second loop. Static keeps it still. Start with a single moving layer so viewers can follow it.',
        hint: 'Preview the full loop before exporting',
        scene: 'ovLook',
        box: [1220, 508, 126, 32]
      },
      {
        id: 'see-movement-over-time',
        title: 'See movement over time',
        body: 'Choose Motion tracks to swap the scene strip for a row per layer. Left is the start of the loop and right is the end. Select the layer you want to animate.',
        hint: 'Choose the same button to bring scenes back',
        scene: 'ovBase',
        box: [1035, 707, 22, 28]
      },
      {
        id: 'pick-a-simple-effect',
        title: 'Pick a simple effect',
        body: 'Try Float or Pulse for automatic motion. For a move you control yourself, use Still and choose where the layer should start and finish.',
        hint: 'Pause playback before placing a key',
        scene: 'ovKeys',
        box: [1086, 557, 260, 48]
      },
      {
        id: 'remember-a-position',
        title: 'Remember a position',
        body: 'A keyframe saves how a layer looks at one moment. Pause, move the time slider to your starting point and choose Set key. A diamond marks that moment.',
        hint: 'Keys store position, size, rotation and opacity',
        scene: 'ovKeys',
        box: [1086, 614, 83, 32]
      },
      {
        id: 'make-the-second-position',
        title: 'Make the second position',
        body: 'Move the time slider forward, then drag the selected name to a new position. With a key already set, moving the layer adds or updates a key at that time.',
        hint: 'Example · Start at 0 seconds and move at 3 seconds',
        scene: 'ovMoved',
        box: [285, 729, 778, 27]
      },
      {
        id: 'watch-the-join',
        title: 'Watch the join',
        body: 'Play through the end and back to the beginning. If the name jumps, bring the last position closer to the first or simplify the movement.',
        hint: 'Turn off Motion tracks to choose another scene',
        scene: 'ovMoved',
        box: [289, 654, 22, 28]
      }
    ]
  },
  overlay_ai: {
    name: 'Overlay Creator · Create with AI',
    steps: [
      {
        id: 'ask-for-a-design-change',
        title: 'Ask for a design change',
        body: 'Open Create with AI from an existing project, or choose it at the start of a new one. Tell it what to keep and what to change.',
        hint: 'Included with Creator and Pro · No credits used',
        scene: 'ovBase',
        box: [7, 251, 28, 28]
      },
      {
        id: 'give-one-clear-instruction',
        title: 'Give one clear instruction',
        body: 'Describe the layout, the colors and where your video will go. For a small revision, name the part that should stay the same.',
        hint: '“Keep the layout and change the accent to sky blue.”',
        scene: 'ovAI',
        box: [55, 757, 313, 54]
      },
      {
        id: 'check-the-scope-of-the-draft',
        title: 'Check the scope of the draft',
        body: 'Look at the small preview first. Scene revision targets your current scene. New pack can change the full set of scenes. Check that the camera opening still fits.',
        hint: 'If the design has changed since the preview, request a fresh draft',
        scene: 'ovDraft',
        box: [66, 507, 291, 164]
      },
      {
        id: 'decide-whether-to-keep-it',
        title: 'Decide whether to keep it',
        body: 'Apply revision puts the draft into your project. Discard leaves it out. You can also describe another change before applying.',
        hint: 'The preview alone doesn’t change the canvas',
        scene: 'ovDraft',
        box: [66, 681, 142, 32]
      },
      {
        id: 'return-to-an-earlier-design',
        title: 'Return to an earlier design',
        body: 'Choose Original or a saved version from the list beside Restore. Then choose Restore to bring that version back onto the canvas.',
        hint: 'Save the project when you’re happy with it',
        scene: 'ovRestore',
        box: [299, 732, 70, 32]
      }
    ]
  },
  overlay_studio: {
    name: 'Recording Studio · Stream overlays',
    steps: [
      {
        id: 'see-your-artwork-over-video',
        title: 'See your artwork over video',
        body: 'Select Split view, then choose Recording Studio. Clippster saves pending changes before opening the selected scene. Resolve any save error before continuing.',
        hint: 'This example uses a host camera and a shared guest window',
        scene: 'ovSplit',
        box: [954, 47, 142, 32]
      },
      {
        id: 'choose-what-to-record',
        title: 'Choose what to record',
        body: 'Select Screen + camera PiP to use both inputs. PiP means picture in picture. Pick the camera and microphone, then share the guest window.',
        hint: 'Check for private information before sharing a screen',
        scene: 'ovStudio',
        box: [17, 136, 245, 60]
      },
      {
        id: 'choose-the-design',
        title: 'Choose the design',
        body: 'Stream overlays lists your projects and saved kits. Pick Friday Live. If the list is empty, save a project in Overlay Creator first.',
        hint: 'Choose No overlay to remove the artwork',
        scene: 'ovStudio',
        box: [1096, 141, 247, 34]
      },
      {
        id: 'match-the-layout-to-your-sources',
        title: 'Match the layout to your sources',
        body: 'Choose Split view for two visible openings. Solo has one large opening for a single speaker. The preview shows which parts of your video remain visible.',
        hint: 'Try 16:9 landscape to match the overlay',
        scene: 'ovStudio',
        box: [1096, 183, 247, 34]
      },
      {
        id: 'put-the-host-on-the-left',
        title: 'Put the host on the left',
        body: 'Under Camera, choose the Webcam frame. This tells Studio where to draw your camera. If the list is missing, pick a scene with a visible frame.',
        hint: 'Use studio layout keeps the normal camera placement',
        scene: 'ovStudio',
        box: [1096, 225, 247, 52]
      },
      {
        id: 'put-the-guest-on-the-right',
        title: 'Put the guest on the right',
        body: 'Under Screen, choose Guest for the shared window. Check both faces in the preview. If one disappears, check for overlapping frames or opaque artwork.',
        hint: 'Use a different opening for each source',
        scene: 'ovStudio',
        box: [1096, 285, 247, 52]
      },
      {
        id: 'know-what-viewers-will-see',
        title: 'Know what viewers will see',
        body: 'During recording, changing Scene appears in the recording immediately. Choose the project before you start. Make a short test and play it back before recording the show.',
        hint: 'Simulated recording · No devices or files used',
        scene: 'ovOnAir',
        box: [1096, 183, 247, 34]
      }
    ]
  },
  overlay_export: {
    name: 'Overlay Creator · Export and OBS',
    steps: [
      {
        id: 'choose-what-to-take-with-you',
        title: 'Choose what to take with you',
        body: 'Export pack gives you files to use outside Clippster. If you only want to record here, use Recording Studio instead.',
        hint: 'Saving a project keeps it editable',
        scene: 'ovBase',
        box: [1233, 47, 110, 32]
      },
      {
        id: 'save-one-still-picture',
        title: 'Save one still picture',
        body: 'A PNG is a still image. Pause on the moment you want, then download the scene. Transparent areas let the camera or screen show through.',
        hint: 'For just one element, select a visible layer before opening Export',
        scene: 'ovExport',
        box: [448, 651, 464, 32]
      },
      {
        id: 'keep-the-movement',
        title: 'Keep the movement',
        body: 'A WebM is a video file. This one is a silent ten-second loop with transparency. If you only see PNG, close Export and switch the design to Animated.',
        hint: 'In OBS use Media Source, enable Loop and leave hardware decoding off',
        scene: 'ovExport',
        box: [448, 585, 464, 32]
      },
      {
        id: 'take-all-the-scenes',
        title: 'Take all the scenes',
        body: 'The ZIP contains each scene as a PNG, plus WebMs for an animated pack. It also includes a scene collection and setup guide for OBS Studio, a streaming app.',
        hint: 'Extract the entire ZIP and keep the files together',
        scene: 'ovExport',
        box: [448, 172, 464, 32]
      },
      {
        id: 'put-video-behind-the-artwork',
        title: 'Put video behind the artwork',
        body: 'In OBS, use Scene Collection → Import and select OBS Scene Collection.json. Switch to the imported collection. Add your camera or game below the artwork.',
        hint: 'If files are missing, choose Search Directory and select the extracted folder',
        scene: 'ovExport',
        box: [448, 241, 464, 38]
      }
    ]
  },
  overlay_conflict: {
    name: 'Overlay Creator · Save recovery',
    steps: [
      {
        id: 'protect-your-edits',
        title: 'Protect your edits',
        body: 'A newer revision was saved elsewhere. Choose Save a copy to keep your edits in a separate project. Reopen the original if you want to see the newer version.',
        hint: 'Don’t close an unsaved project until you’ve decided which edits to keep',
        scene: 'ovConflict',
        box: [517, 47, 90, 32]
      },
      {
        id: 'check-the-saved-version',
        title: 'Check the saved version',
        body: 'Open the project you want from the library and check the scene names. Keep both versions until you’ve confirmed which one to use.',
        hint: 'Save as kit is for reusable templates',
        scene: 'ovProjects',
        box: [266, 358, 201, 20]
      }
    ]
  },
  plan_access: {
    name: 'Your plan',
    steps: [
      {
        id: 'a-paid-plan-opens-the-editor',
        target: 'nav-ai-video',
        title: 'A paid plan opens the editor',
        body: 'Basic, Starter, Creator and Pro can open AI Video Editor. Before starting a new plan, check that you have enough credits for a build. Basic has no monthly credit allowance.',
        hint: 'Check the build price before you begin',
        scene: 'accessPaid',
        box: [10, 506, 212, 30]
      },
      {
        id: 'design-a-stream-layout',
        target: 'nav-overlay-creator',
        title: 'Design a stream layout',
        body: 'Creator includes Overlay Creator, its AI design chat, and stream overlays in Recording Studio. Start a project to make a branded camera frame.',
        hint: 'No credits used for overlay design or revisions',
        scene: 'accessCreator',
        box: [10, 568, 212, 30]
      },
      {
        id: 'make-an-image-in-chat',
        target: 'nav-ai-image',
        title: 'Make an image in chat',
        body: 'Use Image to create and revise a picture with your Creator subscription. Thumbnail is a separate workflow. Check its displayed price before generating.',
        hint: 'Creator includes image chat and revisions',
        scene: 'accessCreator',
        box: [10, 537, 212, 30]
      }
    ]
  },
  thumbnail: {
    name: 'Thumbnail or image?',
    steps: [
      {
        id: 'make-artwork-with-chat',
        title: 'Make artwork with chat',
        body: 'Choose Image to create or revise a picture from descriptions. Give the project a name so you can find it later.',
        hint: 'Included with Creator and Pro · No credits used',
        scene: 'imgType',
        box: [460, 384, 216, 82]
      },
      {
        id: 'make-a-video-cover',
        title: 'Make a video cover',
        body: 'Choose Thumbnail for a YouTube-style cover. You can work from a transcript or an idea. This workflow has its own credit costs. Read the estimate before generating.',
        hint: 'A transcript is the spoken words written out',
        scene: 'thumbType',
        box: [684, 323, 216, 82]
      },
      {
        id: 'keep-the-headline-editable',
        title: 'Keep the headline editable?',
        body: 'Editable keeps the text separate so you can move or rewrite it in Image Editor. Quick puts the headline directly into one finished picture.',
        hint: 'Choose Editable if the title might change',
        scene: 'thumbType',
        box: [460, 445, 440, 82]
      },
      {
        id: 'name-the-project',
        title: 'Name the project',
        body: 'Use the episode or guest’s name. After creating the project, check the credit cost of the next action before committing.',
        hint: 'Example · Friday Live',
        scene: 'thumbType',
        box: [460, 567, 440, 32]
      }
    ]
  }
} satisfies Record<string, TourDefinition>
