/-!
  AGPL-3.0-only · Ecbyts Marketplace Script `aerialim2plume` Formal Specification (Lean 4.36.0)
  Toolchain: leanprover/lean4:v4.36.0 (Pure Lean 4 Core, zero external dependencies, complete proofs)
  Scope (purely geometric, physical and neutrality invariants: zero company names, zero PII, zero value judgments):
    1. Dual-Path Local Ring Subtraction cancels uniform illumination / atmospheric / rainfall bias,
       both pointwise and across arbitrary finite pixel lists (`ringLen * sum(center) - centerLen * sum(ring)`).
    2. Nested Isopleth Ordering: core (50%) <= mid (25%) <= outer (10%) for every positive length.
    3. Advective Groundwater Plume Length is bounded in [210, 480] meters and monotone in hydraulic slope.
    4. Deep Aquifer Direct Radar Extinction: depth >= capillaryRise + penetration => direct coupling = 0.
    5. Monitoring Transect Ordering: PM-01 (upgradient) < PM-02 (source) < PM-03 (axis) < PM-04 (downgradient)
       for every plume length `lenM >= 210`.
    6. Neutral Screening Provenance Gate: without physical sampling, output is strictly `screeningHypothesisOnly`
       and screening score stays in [0, 100] (never certifies clean status, never estimates dissolved mg/L).
-/

namespace EcbytsZero.AerialIm2Plume

/-! ## 1. Dual-Path Local Ring Subtraction Invariance (Pointwise & Arbitrary Pixel Lists) -/

/-- Local spectral/backscatter contrast between target patch and surrounding background ring. -/
def ringContrastInt (centerVal ringVal : Int) : Int :=
  centerVal - ringVal

/-- Any spatially uniform illumination, haze, or rainfall offset cancels identically. -/
theorem ring_dual_path_cancels_uniform_bias
    (centerVal ringVal uniformBias : Int) :
    ringContrastInt (centerVal + uniformBias) (ringVal + uniformBias) =
      ringContrastInt centerVal ringVal := by
  unfold ringContrastInt
  omega

/-- Exact integer sum of pixel intensities across a finite pixel list. -/
def sumIntList : List Int -> Int
  | []      => 0
  | x :: xs => x + sumIntList xs

/-- Uniform additive radiometric offset applied to every pixel in a finite patch. -/
def shiftIntList (bias : Int) (xs : List Int) : List Int :=
  xs.map (fun v => v + bias)

/-- Cross-multiplied mean contrast `ringLen * sum(center) - centerLen * sum(ring)`
    preserving exact integer arithmetic with zero division rounding drift. -/
def scaledPixelListRingContrast (centerPixels ringPixels : List Int) : Int :=
  Int.ofNat ringPixels.length * sumIntList centerPixels -
    Int.ofNat centerPixels.length * sumIntList ringPixels

/-- Shifting every pixel in a finite list by `bias` shifts its sum by `length * bias`. -/
theorem sumIntList_shift (bias : Int) :
    ∀ xs : List Int,
      sumIntList (shiftIntList bias xs) = sumIntList xs + Int.ofNat xs.length * bias
  | [] => by
      simp [shiftIntList, sumIntList]
  | x :: xs => by
      have ih := sumIntList_shift bias xs
      simp only [shiftIntList, List.map_cons, sumIntList, List.length_cons] at ih ⊢
      have hLen : Int.ofNat (xs.length + 1) = Int.ofNat xs.length + 1 := rfl
      rw [ih, hLen, Int.add_mul, Int.one_mul]
      omega

/-- Arbitrary finite pixel list radiometric invariance: adding any constant `uniformBias`
    to every pixel in `centerPixels` and `ringPixels` leaves the cross-multiplied ring contrast
    strictly invariant for any list sizes. -/
theorem ring_contrast_pixel_list_shift_invariant
    (centerPixels ringPixels : List Int)
    (uniformBias : Int) :
    scaledPixelListRingContrast (shiftIntList uniformBias centerPixels) (shiftIntList uniformBias ringPixels) =
      scaledPixelListRingContrast centerPixels ringPixels := by
  unfold scaledPixelListRingContrast
  have hLenC : (shiftIntList uniformBias centerPixels).length = centerPixels.length := by
    unfold shiftIntList
    exact List.length_map _
  have hLenR : (shiftIntList uniformBias ringPixels).length = ringPixels.length := by
    unfold shiftIntList
    exact List.length_map _
  rw [hLenC, hLenR, sumIntList_shift uniformBias centerPixels, sumIntList_shift uniformBias ringPixels]
  rw [Int.mul_add, Int.mul_add]
  have hCross :
      Int.ofNat ringPixels.length * (Int.ofNat centerPixels.length * uniformBias) =
      Int.ofNat centerPixels.length * (Int.ofNat ringPixels.length * uniformBias) := by
    rw [← Int.mul_assoc, Int.mul_comm (Int.ofNat ringPixels.length) (Int.ofNat centerPixels.length), Int.mul_assoc]
  omega

/-! ## 2. Nested Isopleth Geometric Ordering (50% ⊆ 25% ⊆ 10%) -/

/-- Three concentric plume reach lengths (meters) for 50% core, 25% mid, and 10% outer envelopes. -/
structure NestedPlumeEnvelopes where
  core50M : Nat
  mid25M : Nat
  outer10M : Nat
  deriving DecidableEq, Repr

/-- Deterministic integer scaling of concentric isopleths from outer plume length `outerM`. -/
def computeNestedEnvelopes (outerM : Nat) : NestedPlumeEnvelopes :=
  { core50M := (outerM * 38) / 100
    mid25M := (outerM * 68) / 100
    outer10M := outerM }

/-- Core envelope never exceeds mid envelope, and mid never exceeds outer envelope. -/
theorem nested_isopleth_radii_ordered (outerM : Nat) :
    (computeNestedEnvelopes outerM).core50M <= (computeNestedEnvelopes outerM).mid25M ∧
      (computeNestedEnvelopes outerM).mid25M <= (computeNestedEnvelopes outerM).outer10M := by
  unfold computeNestedEnvelopes
  simp
  omega

/-! ## 3. Hydraulic-Slope Advective Length Bounds & Monotonicity -/

/-- Clamps an integer quantity into `[lo, hi]`. -/
def clampNat (lo hi v : Nat) : Nat :=
  Nat.max lo (Nat.min hi v)

/-- Advective groundwater plume length (meters) from hydraulic slope in basis points (`slopeBps`)
    and orbital contrast index (`score0To100`), clamped to `[210, 480]` meters. -/
def advectivePlumeLengthM (slopeBps score0To100 : Nat) : Nat :=
  let raw := 210 + (slopeBps * 38) / 100 + score0To100 * 2
  clampNat 210 480 raw

/-- Plume screening reach always stays within `[210, 480]` meters and grows monotonically with slope. -/
theorem plume_length_bounded_and_monotone_in_slope
    (slope1 slope2 score : Nat)
    (hSlope : slope1 <= slope2) :
    210 <= advectivePlumeLengthM slope1 score ∧
      advectivePlumeLengthM slope1 score <= 480 ∧
      advectivePlumeLengthM slope1 score <= advectivePlumeLengthM slope2 score := by
  unfold advectivePlumeLengthM clampNat
  dsimp only
  simp only [Nat.max_def, Nat.min_def]
  repeat (first | omega | split)

/-! ## 4. Deep Aquifer Direct Surface-Radar Coupling Extinction -/

/-- Direct surface-radar soil moisture coupling to an unconfined water table (millimeters). -/
def capillaryRadarCouplingMm (waterTableDepthMm capillaryRiseMm radarPenetrationMm : Nat) : Nat :=
  let reachMm := capillaryRiseMm + radarPenetrationMm
  if waterTableDepthMm < reachMm then reachMm - waterTableDepthMm else 0

/-- Below the capillary-plus-penetration horizon, direct radar coupling to groundwater is zero. -/
theorem deep_aquifer_zero_direct_sar_coupling
    (waterTableDepthMm capillaryRiseMm radarPenetrationMm : Nat)
    (hDeep : capillaryRiseMm + radarPenetrationMm <= waterTableDepthMm) :
    capillaryRadarCouplingMm waterTableDepthMm capillaryRiseMm radarPenetrationMm = 0 := by
  unfold capillaryRadarCouplingMm
  dsimp only
  split <;> omega

/-! ## 5. Monitoring Well Transect Ordering (PM-01..PM-04) -/

/-- Signed distances (meters) along the hydraulic gradient axis from source (`0`). -/
structure WellTransectPositions where
  pm01UpgradientM : Int
  pm02SourceM : Int
  pm03MidAxisM : Int
  pm04DowngradientM : Int
  deriving DecidableEq, Repr

/-- Deterministic monitoring transect along `-∇H` for a groundwater plume length `lenM >= 210`. -/
def buildWellTransect (lenM : Nat) : WellTransectPositions :=
  { pm01UpgradientM := -90
    pm02SourceM := 10
    pm03MidAxisM := Int.ofNat ((lenM * 42) / 100)
    pm04DowngradientM := Int.ofNat ((lenM * 85) / 100) }

/-- Monitoring points always maintain strict upgradient-to-downgradient ordering for `lenM >= 210`. -/
theorem well_transect_ordered_upgradient_to_downgradient
    (lenM : Nat)
    (hLen : 210 <= lenM) :
    (buildWellTransect lenM).pm01UpgradientM < (buildWellTransect lenM).pm02SourceM ∧
      (buildWellTransect lenM).pm02SourceM < (buildWellTransect lenM).pm03MidAxisM ∧
      (buildWellTransect lenM).pm03MidAxisM < (buildWellTransect lenM).pm04DowngradientM := by
  unfold buildWellTransect
  simp
  omega

/-! ## 6. Neutral Screening Provenance Gate (Never Certifies Clean or Dissolved mg/L) -/

/-- Provenance classification of an `aerialim2plume` output. -/
inductive PlumeProvenance where
  | screeningHypothesisOnly
  | fieldVerifiedWithWells
  deriving DecidableEq, Repr

/-- Neutral output summary returned by the formal kernel. -/
structure AerialPlumeDecision where
  screeningIndex0To100 : Nat
  provenance : PlumeProvenance
  certifiesCleanArea : Bool
  estimatesDissolvedMgL : Bool
  deriving DecidableEq, Repr

/-- Evaluates an aerial/orbital plume hypothesis without physical field confirmation. -/
def evaluateAerialScreening (rawScore : Nat) (hasPhysicalSample : Bool) : AerialPlumeDecision :=
  { screeningIndex0To100 := Nat.min 100 rawScore
    provenance :=
      if hasPhysicalSample then PlumeProvenance.fieldVerifiedWithWells
      else PlumeProvenance.screeningHypothesisOnly
    certifiesCleanArea := false
    estimatesDissolvedMgL := hasPhysicalSample }

/-- Without physical field sampling, `aerialim2plume` stays bounded in `[0, 100]`,
    emits strictly `screeningHypothesisOnly`, and never certifies clean status or `mg/L`. -/
theorem screening_output_bounded_and_never_certifies (rawScore : Nat) :
    (evaluateAerialScreening rawScore false).screeningIndex0To100 <= 100 ∧
      (evaluateAerialScreening rawScore false).provenance = PlumeProvenance.screeningHypothesisOnly ∧
      (evaluateAerialScreening rawScore false).certifiesCleanArea = false ∧
      (evaluateAerialScreening rawScore false).estimatesDissolvedMgL = false := by
  unfold evaluateAerialScreening
  simp [Nat.min_le_left]

end EcbytsZero.AerialIm2Plume
