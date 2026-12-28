// OBS resolves ./ paths when importing a scene collection from its extracted folder.
export function obsCollection(title, scenes) {
  const sources = [];
  const scene_order = scenes.map(({ name, file, animatedFile }, index) => {
    const label = String(index + 1).padStart(2, '0') + ' · ' + (name.trim() || 'Scene');
    const id = animatedFile ? 'ffmpeg_source' : 'image_source';
    const media = {
      name: 'Overlay · ' + label,
      uuid: crypto.randomUUID(),
      id,
      versioned_id: id,
      settings: animatedFile
        ? {
            is_local_file: true,
            local_file: './' + animatedFile,
            looping: true,
            restart_on_activate: true,
            close_when_inactive: true,
            hw_decode: false,
          }
        : { file: './' + file, unload: true },
    };
    sources.push(media, {
      name: label,
      uuid: crypto.randomUUID(),
      id: 'scene',
      versioned_id: 'scene',
      settings: {
        id_counter: 1,
        items: [
          {
            name: media.name,
            source_uuid: media.uuid,
            id: 1,
            visible: true,
            locked: true,
            pos: { x: 0, y: 0 },
            scale: { x: 1, y: 1 },
            align: 5,
            rot: 0,
            bounds_type: 0,
            bounds_align: 0,
            bounds: { x: 0, y: 0 },
          },
        ],
      },
    });
    return { name: label };
  });
  return {
    name: title.trim() || 'Stream overlays',
    sources,
    scene_order,
    current_scene: scene_order[0].name,
    current_program_scene: scene_order[0].name,
    current_transition: 'Fade',
    transition_duration: 300,
    groups: [],
    transitions: [],
  };
}

export function obsInstructions(animated) {
  return [
    'Overlay Creator • OBS Studio',
    '',
    '1. Extract the entire ZIP to a permanent folder. Keep the files together.',
    '2. In OBS choose Scene Collection > Import, select OBS Scene Collection.json and click Import.',
    '3. Switch to the imported collection from the Scene Collection menu. If OBS asks for missing files, choose Search Directory and select the extracted folder.',
    '4. Use a 1920 × 1080 base canvas. For a different canvas, unlock the overlay and use Transform > Fit to Screen.',
    '5. Add your own camera, game capture or chat sources below the overlay. The first-frame opening positions and sizes in pixels are in manifest.json.',
    '',
    'To use an existing scene instead',
    ...(animated
      ? [
          'Add the matching WebM as a Media Source, turn on Local File and Loop and leave hardware decoding off for transparency.',
          'The WebMs are silent 10-second loops at 30 fps. Each matching PNG is a still alternative.',
        ]
      : []),
    'Add a PNG as an Image Source for a static overlay. Keep your capture sources below it.',
    'Captures, live alerts, chat connections and account credentials are not included.',
  ].join('\r\n');
}
