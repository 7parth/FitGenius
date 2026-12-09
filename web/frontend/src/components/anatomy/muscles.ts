export interface Muscle {
  muscleId: string
  key: string
  label: string
  side: string
  group: string
  region: string
  layer: string
}

// Match anatomical IDs, including individually segmented heads of a muscle.
const actions: [RegExp, string, string][] = [
  [
    /pectoralis_major/,
    'Draws the upper arm across the chest and turns it inward.',
    'Bench press · Chest fly',
  ],
  [
    /pectoralis_minor/,
    'Draws the shoulder blade forward and downward against the ribs.',
    'Scapular push-up',
  ],
  [
    /serratus_anterior/,
    'Protracts and upwardly rotates the shoulder blade.',
    'Push-up plus · Wall slide',
  ],
  [/deltoid_anterior/, 'Raises the upper arm forward.', 'Shoulder press · Front raise'],
  [/deltoid_lateral/, 'Raises the upper arm out to the side.', 'Lateral raise'],
  [
    /deltoid_posterior/,
    'Moves the upper arm backward and out to the side.',
    'Reverse fly · Rear-delt row',
  ],
  [/biceps_brachii/, 'Bends the elbow and turns the palm upward.', 'Dumbbell curl · Chin-up'],
  [/brachialis|brachioradialis/, 'Flexes the elbow.', 'Hammer curl · Reverse curl'],
  [/triceps|anconeus/, 'Straightens the elbow.', 'Elbow extension · Close-grip press'],
  [/trapezius_upper|levator_scapulae/, 'Elevates the shoulder blade.', 'Shrug · Loaded carry'],
  [
    /trapezius_middle|rhomboid/,
    'Retracts the shoulder blade toward the spine.',
    'Seated row · Scapular retraction',
  ],
  [/trapezius_lower/, 'Depresses and assists upward rotation of the shoulder blade.', 'Prone Y raise'],
  [/latissimus|teres_major/, 'Extends, adducts and internally rotates the upper arm.', 'Pulldown · Row'],
  [
    /iliocostalis|spinalis|longissimus|multifidus/,
    'Extends and stabilizes the spine.',
    'Back extension · Deadlift',
  ],
  [/rectus_abdominis/, 'Flexes the trunk and controls pelvic tilt.', 'Curl-up · Reverse crunch'],
  [
    /oblique/,
    'Compresses the abdomen and helps rotate and laterally flex the trunk.',
    'Side plank · Cable rotation',
  ],
  [/transversus/, 'Compresses the abdomen and helps stabilize the trunk.', 'Dead bug · Abdominal brace'],
  [/gluteus_maximus/, 'Extends and externally rotates the hip.', 'Hip thrust · Squat'],
  [
    /gluteus_medius|gluteus_minimus|tensor_fasciae/,
    'Abducts the hip and stabilizes the pelvis in single-leg stance.',
    'Lateral band walk · Step-down',
  ],
  [/rectus_femoris/, 'Extends the knee and flexes the hip.', 'Leg extension · Straight-leg raise'],
  [/vastus_/, 'Extends the knee.', 'Squat · Leg extension'],
  [/biceps_femoris_short/, 'Flexes the knee and turns the flexed lower leg outward.', 'Leg curl'],
  [
    /semitendinosus|semimembranosus|biceps_femoris_long/,
    'Bends the knee and extends the hip.',
    'Leg curl · Romanian deadlift',
  ],
  [
    /gastrocnemius|plantaris/,
    'Points the foot downward and assists knee flexion.',
    'Standing calf raise',
  ],
  [/soleus/, 'Plantarflexes the ankle, including with a bent knee.', 'Seated calf raise'],
  [/tibialis_anterior/, 'Lifts the forefoot and turns the sole inward.', 'Tibialis raise'],
  [
    /tibialis_posterior/,
    'Inverts and plantarflexes the foot, supporting the arch.',
    'Resisted inversion',
  ],
  [/carpi.*extensor|extensor_carpi/, 'Extends the wrist.', 'Reverse wrist curl'],
  [/flexor_carpi|palmaris/, 'Flexes the wrist.', 'Wrist curl'],
  [/pollicis/, 'Moves the thumb at its joints.', 'Resisted thumb movement'],
  [
    /extensor_digitorum_longus|extensor_hallucis/,
    'Extends the toes and assists ankle dorsiflexion.',
    'Resisted toe extension',
  ],
  [/flexor_digitorum_longus|flexor_hallucis/, 'Flexes the toes and assists plantarflexion.', 'Toe curl'],
  [/extensor_dig|extensor_indicis/, 'Straightens the fingers.', 'Banded finger extension'],
  [/flexor_digitorum/, 'Flexes the fingers to grip.', 'Farmer carry · Grip squeeze'],
  [
    /pronator|supinator/,
    'Rotates the radius about the ulna to turn the forearm.',
    'Resisted forearm rotation',
  ],
  [/subscapularis/, 'Internally rotates and stabilizes the shoulder.', 'Band internal rotation'],
  [
    /infraspinatus|teres_minor/,
    'Externally rotates and stabilizes the shoulder.',
    'Band external rotation',
  ],
  [/supraspinatus/, 'Assists shoulder abduction and stabilizes the humeral head.', 'Scaption raise'],
  [
    /adductor|gracilis|pectineus/,
    'Draws the thigh toward the midline.',
    'Hip adduction · Copenhagen plank',
  ],
  [/psoas|iliacus|sartorius/, 'Assists hip flexion.', 'Resisted march'],
  [
    /piriformis|obturator|gemellus|quadratus_femoris/,
    'Externally rotates and stabilizes the hip.',
    'Resisted hip external rotation',
  ],
  [
    /quadratus_lumborum/,
    'Laterally flexes the trunk and elevates the pelvis.',
    'Side plank · Suitcase carry',
  ],
  [/coracobrachialis/, 'Flexes and adducts the upper arm.', 'Front raise'],
  [/fibularis/, 'Turns the sole of the foot outward.', 'Resisted ankle eversion'],
  [/popliteus/, 'Helps unlock the knee to initiate flexion.', 'Controlled step-down'],
  [
    /scalenus|sternocleidomastoid|splenius/,
    'Moves and supports the head and cervical spine.',
    'Gentle isometric neck resistance',
  ],
  [
    /serratus_posterior/,
    'Attaches the spine to the ribs and contributes to thoracic proprioception.',
    'Breathing drills',
  ],
]
export const describe = (key: string) => actions.find(([pattern]) => pattern.test(key))

const targets: [RegExp, RegExp, RegExp][] = [
  [/bench|push.?up|chest press/, /pectoralis_major|deltoid_anterior|triceps/, /serratus_anterior/],
  [/leg curl|hamstring curl/, /biceps_femoris|semitendinosus|semimembranosus/, /gastrocnemius/],
  [
    /bicep.*curl|hammer curl|barbell curl|dumbbell curl/,
    /biceps_brachii|brachialis|brachioradialis/,
    /flexor_carpi/,
  ],
  [
    /squat|lunge/,
    /vastus_|rectus_femoris|gluteus_maximus/,
    /biceps_femoris|semitendinosus|semimembranosus|gluteus_medius/,
  ],
  [/lateral raise/, /deltoid_lateral/, /supraspinatus|trapezius_upper/],
  [
    /deadlift/,
    /gluteus_maximus|biceps_femoris_long|semitendinosus|semimembranosus|iliocostalis|longissimus|spinalis/,
    /vastus_|latissimus/,
  ],
  [/overhead press|shoulder press/, /deltoid_anterior|deltoid_lateral|triceps/, /serratus_anterior/],
  [/row|pulldown|pull.?up/, /latissimus_dorsi|rhomboid/, /biceps_brachii|deltoid_posterior/],
  [/plank/, /rectus_abdominis|transversus|oblique/, /serratus_anterior/],
]
export function roleFor(exercise: string, key: string) {
  const rule = targets.find(([match]) => match.test(exercise.toLowerCase()))
  if (rule?.[1].test(key)) return 'Primary target'
  if (rule?.[2].test(key)) return 'Secondary target'
  return rule ? 'Outside mapped targets' : 'No target estimate'
}
