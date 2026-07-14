import type { Energy, ToyCategory, ToyMeta, ToyModule } from '../types';

/**
 * The full registry of all 100 toys. Modules are lazy-loaded so the
 * homepage never pulls in toy engines it doesn't need.
 */

function t(
  id: string,
  name: string,
  description: string,
  instructions: string,
  category: ToyCategory,
  energy: Energy,
  icon: string,
  hue: number,
  load: () => Promise<{ default: ToyModule }>,
  extra: Partial<Pick<ToyMeta, 'a11y' | 'cursor' | 'screenshot'>> = {}
): ToyMeta {
  return {
    id, name, description, instructions, category, energy, icon, hue, load,
    a11y: extra.a11y ?? description,
    cursor: extra.cursor,
    screenshot: extra.screenshot,
  };
}

export const TOYS: ToyMeta[] = [
  // ── Soft materials & tactile ────────────────────────────────────────────
  t('kinetic-sand', 'Kinetic Sand Slicer', 'Drag a blade through smooth kinetic sand and watch it split into clean chunks.', 'Drag across the sand block to slice it. Slices crumble along the cut.', 'tactile', 'calm', '🔪', 35, () => import('../toys/tactile/kinetic-sand'), { screenshot: true }),
  t('slime', 'Stretchy Slime', 'Grab, stretch and poke wobbly slime that snaps back with a squish.', 'Grab the slime and drag to stretch it — release to let it snap back.', 'tactile', 'playful', '🫠', 130, () => import('../toys/tactile/slime')),
  t('bubble-wrap', 'Bubble Wrap', 'Pop bubbles one by one or sweep across whole rows.', 'Tap or drag across bubbles to pop them. Pop them all for a fresh sheet.', 'tactile', 'playful', '🫧', 200, () => import('../toys/tactile/bubble-wrap')),
  t('soap-cutting', 'Soap Cutting', 'Slice patterned soap into thin, curling pieces.', 'Drag downward across the soap bar to shave off thin slices.', 'tactile', 'calm', '🧼', 320, () => import('../toys/tactile/soap-cutting')),
  t('foam-crush', 'Foam Crushing', 'Press deep dents into memory foam and watch it slowly recover.', 'Press and drag to compress the foam — it slowly rises back.', 'tactile', 'calm', '🧽', 45, () => import('../toys/tactile/foam-crush')),
  t('clay-press', 'Clay Press', 'Stamp shapes and letters into soft clay, then roll it smooth again.', 'Pick a stamp and press it into the clay. Use the roller to smooth it out.', 'tactile', 'focused', '🏺', 25, () => import('../toys/tactile/clay-press')),
  t('gel-cube', 'Gel Cube', 'Push and wobble a translucent gel cube full of floating bits.', 'Poke or drag the cube to make it wobble and jiggle.', 'tactile', 'playful', '🧊', 185, () => import('../toys/tactile/gel-cube')),
  t('sponge-squeeze', 'Sponge Squeeze', 'Squeeze water out of a soaked sponge, then let it drink it back up.', 'Press the sponge to squeeze water out. Release over the tray to reabsorb.', 'tactile', 'calm', '💧', 50, () => import('../toys/tactile/sponge-squeeze')),
  t('fabric-wrinkles', 'Soft Fabric Wrinkles', 'Scrunch silky fabric into folds, then iron them perfectly flat.', 'Drag to wrinkle the fabric, then switch to the iron and smooth it away.', 'tactile', 'calm', '🧵', 280, () => import('../toys/tactile/fabric-wrinkles')),
  t('pillow-fluff', 'Pillow Fluffing', 'Squash and fluff a soft pillow until it is perfectly even.', 'Punch the lumps and fluff the flat spots until the pillow is even.', 'tactile', 'playful', '🛏️', 220, () => import('../toys/tactile/pillow-fluff')),

  // ── Liquids & flowing materials ────────────────────────────────────────
  t('ripple-pond', 'Water Ripple Pond', 'Touch calm water to send expanding, interfering ripples.', 'Tap or drag on the pond to create ripples.', 'fluids', 'calm', '🌊', 195, () => import('../toys/fluids/ripple-pond'), { screenshot: true }),
  t('ink-water', 'Color Ink in Water', 'Drop colored ink into water and swirl gentle currents through it.', 'Tap to drop ink, drag to stir currents through the colors.', 'fluids', 'calm', '🎨', 260, () => import('../toys/fluids/ink-water'), { screenshot: true }),
  t('paint-mixing', 'Paint Mixing Tray', 'Blend blobs of paint into new colors with a palette knife.', 'Add paint blobs, then drag through them to mix colors together.', 'fluids', 'focused', '🖌️', 340, () => import('../toys/fluids/paint-mixing'), { screenshot: true }),
  t('lava-lamp', 'Lava Lamp', 'Drag, split and merge warm floating blobs inside a glass lamp.', 'Drag blobs around, tap to split them, or let them drift and merge.', 'fluids', 'calm', '🛋️', 15, () => import('../toys/fluids/lava-lamp'), { screenshot: true }),
  t('oil-water', 'Oil and Water', 'Tilt and stir a container where oil bubbles refuse to mix.', 'Drag to stir, or tilt the container with the tilt slider.', 'fluids', 'calm', '🫒', 60, () => import('../toys/fluids/oil-water')),
  t('honey-pour', 'Honey Pour', 'Pour thick golden honey that stretches, piles and levels itself.', 'Hold to pour honey — move the pointer to aim the stream.', 'fluids', 'calm', '🍯', 40, () => import('../toys/fluids/honey-pour')),
  t('sand-layers', 'Layered Sand Pour', 'Pour colored sand into a jar to build striped landscapes.', 'Pick a color and hold to pour sand into the jar.', 'fluids', 'calm', '⏳', 30, () => import('../toys/fluids/sand-layers'), { screenshot: true }),
  t('bottle-fill', 'Bottle Filling', 'Fill each bottle exactly to the line without spilling.', 'Hold to pour. Stop exactly at the marked line, then move to the next bottle.', 'fluids', 'focused', '🍾', 175, () => import('../toys/fluids/bottle-fill')),
  t('wave-tank', 'Wave Tank', 'Push waves across a tank and float toys on the surface.', 'Drag across the water to make waves. Floating objects ride them.', 'fluids', 'playful', '🌊', 205, () => import('../toys/fluids/wave-tank')),
  t('fluid-vortex', 'Fluid Vortex', 'Stir glowing liquid into whirlpools that carry drifting particles.', 'Drag in circles to stir up a glowing vortex.', 'fluids', 'focused', '🌀', 240, () => import('../toys/fluids/fluid-vortex'), { screenshot: true }),

  // ── Cleaning & restoration ─────────────────────────────────────────────
  t('pressure-wash', 'Pressure Washing', 'Blast years of grime off a dirty wall with a pressure washer.', 'Hold and sweep to spray. Clean every last patch of grime.', 'cleaning', 'focused', '🚿', 190, () => import('../toys/cleaning/pressure-wash')),
  t('squeegee', 'Window Squeegee', 'Spray foamy cleaner and squeegee the glass streak-free.', 'Tap to spray foam, then drag the squeegee in straight pulls.', 'cleaning', 'focused', '🪟', 210, () => import('../toys/cleaning/squeegee')),
  t('crumb-vacuum', 'Crumb Vacuum', 'Guide a little vacuum through crumbs and glitter — but not the coins.', 'Move the vacuum over crumbs to suck them up. Avoid the coins!', 'cleaning', 'focused', '🧹', 45, () => import('../toys/cleaning/crumb-vacuum')),
  t('rug-cleaning', 'Dirty Rug Cleaning', 'Soap, scrub and rinse a filthy rug to reveal its bright pattern.', 'Soap it, scrub it, then rinse to reveal the pattern underneath.', 'cleaning', 'focused', '🧼', 0, () => import('../toys/cleaning/rug-cleaning')),
  t('rust-removal', 'Rust Removal', 'Sand rusted metal until it gleams like a mirror.', 'Scrub the rust away in passes — keep going until the metal shines.', 'cleaning', 'focused', '🔩', 20, () => import('../toys/cleaning/rust-removal')),
  t('car-wash', 'Car Wash', 'Foam, scrub, rinse and polish a car to a perfect shine.', 'Follow the stages: foam, scrub, rinse, then polish.', 'cleaning', 'playful', '🚗', 215, () => import('../toys/cleaning/car-wash')),
  t('chalkboard', 'Chalkboard Eraser', 'Erase chalk scribbles and watch the dust puff and drift.', 'Drag the eraser across the chalk. Fast swipes kick up more dust.', 'cleaning', 'calm', '🖍️', 120, () => import('../toys/cleaning/chalkboard')),
  t('pixel-cleanup', 'Pixel Cleanup', 'Repaint corrupted pixels to restore a tiny pixel-art scene.', 'Tap glitched pixels to restore them to their true colors.', 'cleaning', 'focused', '🖼️', 275, () => import('../toys/cleaning/pixel-cleanup')),
  t('leaf-sweeper', 'Leaf Sweeper', 'Blow scattered autumn leaves into one tidy pile.', 'Hold to blow air and herd every leaf into the target circle.', 'cleaning', 'playful', '🍂', 28, () => import('../toys/cleaning/leaf-sweeper')),
  t('smudge-cleaner', 'Screen Smudge Cleaner', 'Wipe fingerprints and smudges off glass until it squeaks.', 'Wipe the cloth over every smudge until the glass is spotless.', 'cleaning', 'calm', '📱', 200, () => import('../toys/cleaning/smudge-cleaner')),

  // ── Organizing & sorting ───────────────────────────────────────────────
  t('ball-sorter', 'Color Ball Sorter', 'Drag rolling colored balls into their matching tubes.', 'Drag each ball to the tube of the same color.', 'organizing', 'focused', '🎱', 350, () => import('../toys/organizing/ball-sorter')),
  t('drawer-organizer', 'Perfect Drawer Organizer', 'Fit every object into its exact spot in the drawer.', 'Drag each item into its matching outline.', 'organizing', 'focused', '🗄️', 35, () => import('../toys/organizing/drawer-organizer')),
  t('bookshelf-sort', 'Bookshelf Sort', 'Arrange messy books by height or color into a tidy shelf.', 'Drag books left and right until the shelf is perfectly ordered.', 'organizing', 'focused', '📚', 25, () => import('../toys/organizing/bookshelf-sort')),
  t('cable-untangle', 'Cable Untangler', 'Pull crossed cables apart until none of them overlap.', 'Drag the cable ends until no cables cross each other.', 'organizing', 'focused', '🔌', 220, () => import('../toys/organizing/cable-untangle')),
  t('shape-packing', 'Shape Packing', 'Rotate and place shapes to fill the container perfectly.', 'Drag shapes into the tray. Tap a shape to rotate it.', 'organizing', 'focused', '📦', 265, () => import('../toys/organizing/shape-packing')),
  t('coin-stacker', 'Coin Stacker', 'Stack wobbly coins into a perfectly aligned tower.', 'Tap to drop each coin — time it so the stack stays aligned.', 'organizing', 'focused', '🪙', 45, () => import('../toys/organizing/coin-stacker')),
  t('bead-threading', 'Bead Threading', 'Thread colorful beads onto a string to match the pattern.', 'Drag beads onto the string in the pattern shown.', 'organizing', 'calm', '📿', 310, () => import('../toys/organizing/bead-threading')),
  t('tile-alignment', 'Tile Alignment', 'Nudge crooked wall tiles until every line is perfectly straight.', 'Tap tiles to straighten them until the whole wall is aligned.', 'organizing', 'calm', '🀄', 180, () => import('../toys/organizing/tile-alignment')),
  t('shelf-restock', 'Grocery Shelf Restock', 'Face-up a grocery shelf: every product pulled forward and aligned.', 'Drag products into matching rows and pull each one to the front edge.', 'organizing', 'focused', '🛒', 90, () => import('../toys/organizing/shelf-restock')),
  t('gradient-sort', 'Gradient Sort', 'Swap shuffled color tiles until the gradient flows perfectly.', 'Tap two tiles to swap them. Recreate the smooth gradient.', 'organizing', 'focused', '🌈', 285, () => import('../toys/organizing/gradient-sort')),

  // ── Peeling, cutting & breaking ────────────────────────────────────────
  t('film-peel', 'Protective Film Peel', 'Peel the plastic film off a brand-new device in one slow pull.', 'Grab the lifted corner and slowly drag to peel the film away.', 'cutting', 'calm', '📱', 195, () => import('../toys/cutting/film-peel')),
  t('sticker-peel', 'Sticker Peel', 'Lift a sticker corner and peel it off cleanly without tearing.', 'Peel slowly from the corner — too fast and it tears!', 'cutting', 'focused', '🏷️', 335, () => import('../toys/cutting/sticker-peel')),
  t('tape-pull', 'Tape Pull', 'Pull crisp strips of tape and cut them on the dispenser edge.', 'Drag to pull tape out, then flick down at the blade to cut it.', 'cutting', 'calm', '📼', 50, () => import('../toys/cutting/tape-pull')),
  t('ice-cracking', 'Ice Cracking', 'Tap frozen ice to spread cracks until it shatters into shards.', 'Tap the ice repeatedly — cracks spread until it breaks apart.', 'cutting', 'playful', '🧊', 200, () => import('../toys/cutting/ice-cracking')),
  t('chocolate-snap', 'Chocolate Snap', 'Break chocolate bars along their grooves with a clean snap.', 'Drag across a groove to snap the chocolate along it.', 'cutting', 'calm', '🍫', 25, () => import('../toys/cutting/chocolate-snap')),
  t('paper-tear', 'Paper Tear', 'Tear sheets of paper along satisfyingly fuzzy edges.', 'Drag across the paper to tear it — follow the guide or tear freely.', 'cutting', 'calm', '📄', 40, () => import('../toys/cutting/paper-tear')),
  t('paper-shredder', 'Paper Shredder', 'Feed colorful sheets into a shredder and watch the ribbons fall.', 'Drag a sheet into the slot and watch it shred into strips.', 'cutting', 'playful', '🗞️', 230, () => import('../toys/cutting/paper-shredder')),
  t('glass-fracture', 'Glass Fracture', 'Tap tempered glass and watch beautiful cracks spider outward.', 'Tap the glass to grow cracks — enough taps and it shatters safely.', 'cutting', 'chaotic', '🪞', 190, () => import('../toys/cutting/glass-fracture')),
  t('cake-slice', 'Perfect Cake Slice', 'Slice a cake into perfectly equal pieces.', 'Drag from the center outward to cut. Aim for equal slices!', 'cutting', 'focused', '🍰', 330, () => import('../toys/cutting/cake-slice')),
  t('fruit-slice', 'Fruit Slice Flow', 'Swipe through drifting fruit that splits with a juicy splash.', 'Swipe through floating fruit to slice it in half.', 'cutting', 'playful', '🍉', 100, () => import('../toys/cutting/fruit-slice')),

  // ── Drawing & creative tools ───────────────────────────────────────────
  t('symmetry-painter', 'Symmetry Painter', 'Paint strokes that mirror across adjustable symmetry axes.', 'Draw anywhere — your strokes mirror around the center.', 'drawing', 'calm', '🦋', 290, () => import('../toys/drawing/symmetry-painter'), { screenshot: true }),
  t('spirograph', 'Spirograph Studio', 'Spin nested gears into intricate looping line art.', 'Adjust the gears and press play — or drag to spin manually.', 'drawing', 'focused', '⚙️', 250, () => import('../toys/drawing/spirograph'), { screenshot: true }),
  t('neon-ribbon', 'Neon Ribbon', 'Draw glowing ribbons that curl and slowly fade.', 'Draw to leave flowing glowing ribbons behind your pointer.', 'drawing', 'calm', '✨', 270, () => import('../toys/drawing/neon-ribbon'), { screenshot: true }),
  t('string-art', 'String Art', 'Stretch virtual string between pins to weave geometric art.', 'Tap pins in sequence to stretch string between them.', 'drawing', 'focused', '🧶', 15, () => import('../toys/drawing/string-art'), { screenshot: true }),
  t('pixel-mosaic', 'Pixel Mosaic', 'Fill a grid with tiles to complete cozy pixel patterns.', 'Tap cells to paint them. Follow the pattern or freestyle.', 'drawing', 'calm', '🧩', 160, () => import('../toys/drawing/pixel-mosaic'), { screenshot: true }),
  t('mandala', 'Mandala Builder', 'Stamp shapes that repeat in rings around a center point.', 'Draw or stamp — everything repeats around the mandala center.', 'drawing', 'calm', '🪷', 300, () => import('../toys/drawing/mandala'), { screenshot: true }),
  t('sand-drawing', 'Sand Drawing', 'Carve lines into soft sand, then shake the tray smooth.', 'Draw in the sand with your finger. Shake to erase.', 'drawing', 'calm', '🏖️', 38, () => import('../toys/drawing/sand-drawing'), { screenshot: true }),
  t('calligraphy', 'Calligraphy Flow', 'Draw flowing ink strokes that thin and thicken with speed.', 'Draw slowly for thick strokes, quickly for thin elegant lines.', 'drawing', 'calm', '🖋️', 230, () => import('../toys/drawing/calligraphy'), { screenshot: true }),
  t('stained-glass', 'Stained Glass Maker', 'Divide glass into panels and fill them with glowing color.', 'Draw lines to divide the glass, then tap panels to color them.', 'drawing', 'focused', '⛪', 280, () => import('../toys/drawing/stained-glass'), { screenshot: true }),
  t('paint-roller', 'Paint Roller', 'Roll thick, even coats of fresh paint across a wall.', 'Drag the roller in smooth strokes to cover the wall evenly.', 'drawing', 'calm', '🎨', 165, () => import('../toys/drawing/paint-roller')),

  // ── Particles & visual effects ─────────────────────────────────────────
  t('particle-magnet', 'Particle Magnet', 'Place magnets that pull and push thousands of particles.', 'Tap to place magnets — drag particles into flowing patterns.', 'particles', 'focused', '🧲', 215, () => import('../toys/particles/particle-magnet'), { screenshot: true }),
  t('galaxy-maker', 'Galaxy Maker', 'Swirl stars and dust into your own spiral galaxy.', 'Drag to fling stars into orbit around the core.', 'particles', 'calm', '🌌', 255, () => import('../toys/particles/galaxy-maker'), { screenshot: true }),
  t('firework-designer', 'Firework Designer', 'Draw a shape, pick colors, then launch it as a firework.', 'Draw a shape in the box, then launch it into the night sky.', 'particles', 'playful', '🎆', 315, () => import('../toys/particles/firework-designer'), { screenshot: true }),
  t('confetti-cannon', 'Confetti Cannon', 'Blast confetti and steer it with wind and gravity.', 'Aim and tap to fire confetti. Use wind to steer the pieces.', 'particles', 'playful', '🎉', 345, () => import('../toys/particles/confetti-cannon')),
  t('snow-globe', 'Snow Globe', 'Shake a cozy snow globe and watch the flakes settle.', 'Shake or drag the globe to stir up the snow.', 'particles', 'calm', '❄️', 210, () => import('../toys/particles/snow-globe'), { screenshot: true }),
  t('spark-trail', 'Spark Trail', 'Shower bouncing sparks from your fingertip.', 'Move your pointer to shed glowing sparks that bounce and fade.', 'particles', 'playful', '🔥', 30, () => import('../toys/particles/spark-trail'), { screenshot: true }),
  t('digital-smoke', 'Digital Smoke', 'Push soft clouds of smoke around with your hands.', 'Drag through the smoke to push and swirl it.', 'particles', 'calm', '💨', 240, () => import('../toys/particles/digital-smoke'), { screenshot: true }),
  t('glitter-pool', 'Glitter Pool', 'Drag through liquid glitter that sparkles around your touch.', 'Sweep through the glitter and watch it flow and flash.', 'particles', 'calm', '✨', 300, () => import('../toys/particles/glitter-pool'), { screenshot: true }),
  t('firefly-field', 'Firefly Field', 'Carry a lantern through a dark meadow as fireflies gather.', 'Move the light slowly — fireflies drift toward its glow.', 'particles', 'calm', '🪰', 65, () => import('../toys/particles/firefly-field'), { screenshot: true }),
  t('particle-portal', 'Particle Portal', 'Draw portal pairs that teleport streams of particles.', 'Drag to place a portal pair — particles flow in one and out the other.', 'particles', 'focused', '🌀', 175, () => import('../toys/particles/particle-portal'), { screenshot: true }),

  // ── Mechanical & physics ───────────────────────────────────────────────
  t('marble-run', 'Marble Run', 'Build ramps and funnels, then release a stream of marbles.', 'Drag to draw ramps, then press release to send marbles down.', 'physics', 'focused', '🔮', 205, () => import('../toys/physics/marble-run')),
  t('domino-builder', 'Domino Builder', 'Lay winding domino trails and knock them all down.', 'Drag to place a trail of dominoes, then tap the first one.', 'physics', 'focused', '🁢', 355, () => import('../toys/physics/domino-builder')),
  t('gear-machine', 'Gear Machine', 'Connect spinning gears so motion flows through the machine.', 'Place gears so they mesh with the golden drive gear.', 'physics', 'focused', '⚙️', 40, () => import('../toys/physics/gear-machine')),
  t('newtons-cradle', "Newton's Cradle", 'Swing steel balls and watch energy click through the cradle.', 'Drag a ball to the side and release.', 'physics', 'calm', '🖱️', 220, () => import('../toys/physics/newtons-cradle')),
  t('harmonograph', 'Pendulum Harmonograph', 'Release swinging pendulums that draw evolving geometry.', 'Adjust the pendulums and press start — the pen draws as they decay.', 'physics', 'calm', '📈', 265, () => import('../toys/physics/harmonograph'), { screenshot: true }),
  t('ball-maze', 'Ball Bearing Maze', 'Tilt a wooden maze to roll steel balls into their holes.', 'Drag to tilt the maze and guide every ball into a hole.', 'physics', 'focused', '🎯', 30, () => import('../toys/physics/ball-maze')),
  t('spring-compress', 'Spring Compression', 'Compress and release bouncy springs with adjustable stiffness.', 'Drag a spring down, then release and watch it bounce.', 'physics', 'playful', '🪀', 150, () => import('../toys/physics/spring-compress')),
  t('balance-builder', 'Balance Builder', 'Stack weights on a seesaw and find perfect equilibrium.', 'Drag weights onto the beam to balance both sides.', 'physics', 'focused', '⚖️', 45, () => import('../toys/physics/balance-builder')),
  t('pachinko', 'Pachinko Board', 'Rain balls through a field of pins into scoring pockets.', 'Tap or hold at the top to drop balls through the pins.', 'physics', 'playful', '🏮', 340, () => import('../toys/physics/pachinko')),
  t('chain-reaction', 'Chain Reaction Machine', 'Arrange ramps, dominoes and fans into one glorious reaction.', 'Place parts from the palette, then drop the ball to start the chain.', 'physics', 'chaotic', '🎬', 15, () => import('../toys/physics/chain-reaction')),

  // ── Buttons, switches & small actions ──────────────────────────────────
  t('switch-wall', 'Clicky Switch Wall', 'Flip a wall of chunky switches, toggles and sliders.', 'Flip, press, slide and toggle everything on the panel.', 'mechanical', 'playful', '🎛️', 235, () => import('../toys/mechanical/switch-wall')),
  t('mech-keyboard', 'Mechanical Keyboard', 'Type on a thocky mechanical keyboard with reactive lighting.', 'Type on your keyboard or tap the on-screen keys.', 'mechanical', 'playful', '⌨️', 250, () => import('../toys/mechanical/mech-keyboard')),
  t('combo-safe', 'Combination Safe', 'Feel for the clicks and crack the safe combination.', 'Rotate the dial slowly — subtle clicks hint at the right numbers.', 'mechanical', 'focused', '🔐', 45, () => import('../toys/mechanical/combo-safe')),
  t('zipper', 'Zipper', 'Glide a zipper up and down a cozy jacket.', 'Grab the pull tab and drag it along the zipper track.', 'mechanical', 'calm', '🧥', 215, () => import('../toys/mechanical/zipper')),
  t('rotary-dial', 'Rotary Dial', 'Spin a vintage rotary phone dial and let it click back.', 'Drag a number around to the stop, then release.', 'mechanical', 'calm', '☎️', 20, () => import('../toys/mechanical/rotary-dial')),
  t('stamp-press', 'Stamp Press', 'Press ink stamps onto paper in tidy repeating patterns.', 'Pick a stamp and ink color, then tap the paper to print.', 'mechanical', 'calm', '📮', 0, () => import('../toys/mechanical/stamp-press'), { screenshot: true }),
  t('hole-punch', 'Hole Punch Patterns', 'Punch crisp holes and shower paper confetti dots.', 'Tap to punch holes in the paper. The dots pile up below.', 'mechanical', 'playful', '📎', 190, () => import('../toys/mechanical/hole-punch')),
  t('snap-buttons', 'Snap Buttons', 'Line up fabric snaps and press until they click shut.', 'Drag each snap over its base, then press to click it closed.', 'mechanical', 'focused', '🧷', 320, () => import('../toys/mechanical/snap-buttons')),
  t('lock-key', 'Lock and Key', 'Set the pins and turn the key on ever-trickier locks.', 'Raise each pin to the line, then turn the key.', 'mechanical', 'focused', '🗝️', 42, () => import('../toys/mechanical/lock-key')),
  t('clock-assembly', 'Clock Assembly', 'Fit gears and hands into a clock and set it ticking.', 'Drag each part to its slot. The clock starts when complete.', 'mechanical', 'focused', '🕰️', 35, () => import('../toys/mechanical/clock-assembly')),

  // ── Nature & calming environments ──────────────────────────────────────
  t('zen-garden', 'Zen Garden', 'Rake calm ripples of sand around weathered stones.', 'Drag the rake through the sand. Move stones by dragging them.', 'nature', 'calm', '🪨', 35, () => import('../toys/nature/zen-garden'), { screenshot: true }),
  t('bonsai-trim', 'Bonsai Trimmer', 'Snip stray branches to sculpt a graceful bonsai tree.', 'Tap leaves and branches to trim them into shape.', 'nature', 'calm', '🌳', 130, () => import('../toys/nature/bonsai-trim'), { screenshot: true }),
  t('flower-bloom', 'Flower Bloom', 'Tend sunlight and water to coax flowers into bloom.', 'Balance sun and water to make each flower bloom. Pet the petals!', 'nature', 'calm', '🌸', 320, () => import('../toys/nature/flower-bloom'), { screenshot: true }),
  t('cloud-sculptor', 'Cloud Sculptor', 'Push and pull fluffy clouds into new shapes.', 'Drag to stretch and carve the clouds drifting by.', 'nature', 'calm', '☁️', 205, () => import('../toys/nature/cloud-sculptor')),
  t('grass-mowing', 'Grass Mowing', 'Mow overgrown grass into crisp, striped lawn patterns.', 'Drive the mower through the grass to cut clean stripes.', 'nature', 'focused', '🌱', 110, () => import('../toys/nature/grass-mowing')),
  t('hedge-trimming', 'Hedge Trimming', 'Shear shaggy hedges into smooth geometric shapes.', 'Drag the trimmer along the guide to shape the hedge.', 'nature', 'focused', '🌲', 140, () => import('../toys/nature/hedge-trimming')),
  t('rock-skipping', 'Rock Skipping', 'Skim flat stones across a still evening lake.', 'Drag back and release to throw — flat and fast skips best.', 'nature', 'playful', '🪨', 215, () => import('../toys/nature/rock-skipping')),
  t('pebble-stacking', 'Pebble Stacking', 'Balance smooth river stones into a quiet little tower.', 'Drag pebbles onto the stack — place them carefully so it balances.', 'nature', 'focused', '🗿', 30, () => import('../toys/nature/pebble-stacking')),
  t('rain-glass', 'Rain on Glass', 'Watch raindrops race down a window, then wipe them away.', 'Watch drops merge and slide. Drag to wipe the glass clear.', 'nature', 'calm', '🌧️', 220, () => import('../toys/nature/rain-glass'), { screenshot: true }),
  t('satisfaction-machine', 'Ultimate Satisfaction Machine', 'Combine balls, gears, dominoes, fans and paint into one glorious machine.', 'Place parts from the palette, then press GO. Save your favorite layouts.', 'physics', 'chaotic', '🏗️', 280, () => import('../toys/physics/satisfaction-machine'), { screenshot: true }),
];

export const TOY_INDEX: Record<string, number> = Object.fromEntries(
  TOYS.map((toy, i) => [toy.id, i])
);

export function getToy(id: string): ToyMeta | undefined {
  return TOYS[TOY_INDEX[id]];
}

export const CATEGORY_LABELS: Record<ToyCategory, string> = {
  tactile: 'Tactile',
  fluids: 'Fluids',
  cleaning: 'Cleaning',
  organizing: 'Organizing',
  cutting: 'Cutting',
  drawing: 'Drawing',
  particles: 'Particles',
  physics: 'Physics',
  mechanical: 'Mechanical',
  nature: 'Nature',
};

export const ENERGY_LABELS: Record<string, string> = {
  calm: 'Calm',
  focused: 'Focused',
  playful: 'Playful',
  chaotic: 'Chaotic',
};

/** Toy of the day — deterministic from the date. */
export function toyOfTheDay(): ToyMeta {
  const d = new Date();
  const seed = d.getFullYear() * 372 + d.getMonth() * 31 + d.getDate();
  return TOYS[seed % TOYS.length];
}

/** Random toy avoiding recently played where possible. */
export function surpriseToy(recents: string[]): ToyMeta {
  const fresh = TOYS.filter((t) => !recents.includes(t.id));
  const pool = fresh.length > 0 ? fresh : TOYS;
  return pool[Math.floor(Math.random() * pool.length)];
}
