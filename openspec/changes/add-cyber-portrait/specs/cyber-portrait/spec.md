## ADDED Requirements

### Requirement: Same interaction as editorial
The cyber page SHALL provide the same layout and interaction flow as the editorial page: gaze tracking, hold 3 seconds to fire, drag to leave a trail, self-spreading after release above 10% coverage, revealing the next page, and double-click restore.

#### Scenario: Locked while spreading
- **WHEN** the dissolve is spreading and the user double-clicks
- **THEN** nothing is restored and the spread continues

### Requirement: Tech visual language
The cyber page SHALL render all effects in a tech style: HUD reticle irises, circuit traces, holographic aura, cyan data beams, lock-on frames, pixel fragments, and a pixelated digital dissolve instead of fire and burn marks.

#### Scenario: Firing
- **WHEN** the user holds the pointer for 3 seconds
- **THEN** a SYSTEM OVERRIDE panel is swept away by a scan line and cyan beams fire from both eyes to the pointer

### Requirement: Editorial unchanged
Shared editorial modules SHALL keep their previous behavior when no appearance options are passed.

#### Scenario: Editorial regression
- **WHEN** the editorial page is used as before
- **THEN** it still shows the black-fire visuals
