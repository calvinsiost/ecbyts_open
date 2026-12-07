/-!
  AGPL-3.0-only -- Ecbyts Zero Formal Specification for CONAMA 420/2009 vs CETESB DD 125/2021
  Toolchain: leanprover/lean4:v4.36.0 (Pure Lean 4 Core, zero external dependencies, zero sorry)

  Formalizes:
  1. Exact rational concentration comparisons (`RatPos`) without IEEE-754 floating-point drift.
  2. Real 4-tier normative classification (`CLEAN`, `PREVENTION`, `INVESTIGATION`, `INTERVENTION`)
     against ordered thresholds `vp <= vi <= cma`, with exact biconditional (`<->`) interval
     characterizations that genuinely require `RatPos.le vp vi` and `RatPos.le vi cma`.
  3. Left-censored `<LQ` (below quantification limit) guard with 3 censoring states
     (`belowLqCompliant`, `belowLqLabAlertLqAboveVp`, `belowLqLabAlertLqAboveVi`):
     non-detect readings never emit a confirmed quantified exceedance, and `<LQ` alert severity
     is monotonically non-decreasing in `LQ`.
  4. Strict jurisdiction separation witnesses with official statutory groundwater VIs:
     * Toluene 240 ug/L: exceeds CETESB DD 125/2021 (30 ug/L) while compliant under CONAMA 420 (700 ug/L).
     * TCE 15 ug/L: exceeds CETESB DD 125/2021 (4 ug/L) while compliant under CONAMA 420 (70 ug/L).
-/

namespace EcbytsZero.Conama420Cetesb125

/-- Exact rational with strictly positive denominator `den = denPos + 1 >= 1`. -/
structure RatPos where
  num : Int
  denPos : Nat
  deriving DecidableEq, Repr

def RatPos.den (q : RatPos) : Int := Int.ofNat (q.denPos + 1)

def RatPos.ofInt (n : Int) : RatPos := { num := n, denPos := 0 }

def RatPos.le (a b : RatPos) : Prop := a.num * b.den ≤ b.num * a.den

def RatPos.lt (a b : RatPos) : Prop := a.num * b.den < b.num * a.den

instance : DecidableRel RatPos.le :=
  fun a b => inferInstanceAs (Decidable (a.num * b.den ≤ b.num * a.den))

instance : DecidableRel RatPos.lt :=
  fun a b => inferInstanceAs (Decidable (a.num * b.den < b.num * a.den))

theorem RatPos.le_refl (a : RatPos) : RatPos.le a a :=
  Int.le_refl _

theorem RatPos.not_le_iff_lt {a b : RatPos} : (¬ RatPos.le a b) ↔ RatPos.lt b a := by
  unfold RatPos.le RatPos.lt
  omega

theorem RatPos.le_trans {a b c : RatPos} (hab : RatPos.le a b) (hbc : RatPos.le b c) :
    RatPos.le a c := by
  unfold RatPos.le at hab hbc ⊢
  have haNonneg : (0 : Int) ≤ a.den := by unfold RatPos.den; simp; omega
  have hbPos : (0 : Int) < b.den := by unfold RatPos.den; simp
  have hcNonneg : (0 : Int) ≤ c.den := by unfold RatPos.den; simp; omega
  have h1 : a.num * b.den * c.den ≤ b.num * a.den * c.den :=
    Int.mul_le_mul_of_nonneg_right hab hcNonneg
  have h2 : b.num * c.den * a.den ≤ c.num * b.den * a.den :=
    Int.mul_le_mul_of_nonneg_right hbc haNonneg
  have hMid : b.num * a.den * c.den = b.num * c.den * a.den := by
    rw [Int.mul_assoc, Int.mul_comm a.den c.den, ← Int.mul_assoc]
  have hLeft : a.num * c.den * b.den = a.num * b.den * c.den := by
    rw [Int.mul_assoc, Int.mul_comm c.den b.den, ← Int.mul_assoc]
  have hRight : c.num * a.den * b.den = c.num * b.den * a.den := by
    rw [Int.mul_assoc, Int.mul_comm a.den b.den, ← Int.mul_assoc]
  have hCombined : a.num * c.den * b.den ≤ c.num * a.den * b.den := by
    rw [hLeft, hRight]
    exact Int.le_trans h1 (hMid ▸ h2)
  exact Int.le_of_mul_le_mul_right hCombined hbPos

theorem RatPos.lt_of_le_of_lt {a b c : RatPos} (hab : RatPos.le a b) (hbc : RatPos.lt b c) :
    RatPos.lt a c := by
  unfold RatPos.le at hab
  unfold RatPos.lt at hbc ⊢
  have haPos : (0 : Int) < a.den := by unfold RatPos.den; simp
  have hbPos : (0 : Int) < b.den := by unfold RatPos.den; simp
  have hcPos : (0 : Int) < c.den := by unfold RatPos.den; simp
  have h1 : a.num * b.den * c.den ≤ b.num * a.den * c.den :=
    Int.mul_le_mul_of_nonneg_right hab (Int.le_of_lt hcPos)
  have h2 : b.num * c.den * a.den < c.num * b.den * a.den :=
    Int.mul_lt_mul_of_pos_right hbc haPos
  have hMid : b.num * a.den * c.den = b.num * c.den * a.den := by
    rw [Int.mul_assoc, Int.mul_comm a.den c.den, ← Int.mul_assoc]
  have hLeft : a.num * c.den * b.den = a.num * b.den * c.den := by
    rw [Int.mul_assoc, Int.mul_comm c.den b.den, ← Int.mul_assoc]
  have hRight : c.num * a.den * b.den = c.num * b.den * a.den := by
    rw [Int.mul_assoc, Int.mul_comm a.den b.den, ← Int.mul_assoc]
  have hCombined : a.num * c.den * b.den < c.num * a.den * b.den := by
    rw [hLeft, hRight]
    exact Int.lt_of_le_of_lt h1 (hMid ▸ h2)
  exact Int.lt_of_mul_lt_mul_right hCombined (Int.le_of_lt hbPos)

inductive Jurisdiction where
  | conama420Federal
  | cetesbDd125Sp
  deriving DecidableEq, Repr

/-- Complete 4-tier quantified verdicts plus 3 left-censored `<LQ` QA/QC states (zero dead variants). -/
inductive ScreeningVerdict where
  | belowLqCompliant
  | belowLqLabAlertLqAboveVp
  | belowLqLabAlertLqAboveVi
  | CLEAN
  | PREVENTION
  | INVESTIGATION
  | INTERVENTION
  deriving DecidableEq, Repr

/-- Ordinal severity rank preserving strict ordering within `<LQ` alerts and across all 4 quantified tiers. -/
def verdictRank : ScreeningVerdict → Nat
  | .belowLqCompliant         => 0
  | .belowLqLabAlertLqAboveVp => 1
  | .belowLqLabAlertLqAboveVi => 2
  | .CLEAN                    => 3
  | .PREVENTION               => 4
  | .INVESTIGATION            => 5
  | .INTERVENTION             => 6

/-- Predicate identifying confirmed quantified exceedances above `VP` (never triggered by `<LQ`). -/
def isConfirmedExceedance : ScreeningVerdict → Bool
  | .PREVENTION    => true
  | .INVESTIGATION => true
  | .INTERVENTION  => true
  | _              => false

structure LabReading where
  value : RatPos
  belowQuantificationLimit : Bool
  deriving DecidableEq, Repr

/-- Evaluates a laboratory reading against ordered thresholds `(vp, vi, cma)`
    while preserving full 4-tier classification and left-censored `<LQ` semantics. -/
def evaluateReading (reading : LabReading) (vp vi cma : RatPos) : ScreeningVerdict :=
  if reading.belowQuantificationLimit then
    if RatPos.le reading.value vp then
      ScreeningVerdict.belowLqCompliant
    else if RatPos.le reading.value vi then
      ScreeningVerdict.belowLqLabAlertLqAboveVp
    else
      ScreeningVerdict.belowLqLabAlertLqAboveVi
  else if RatPos.le reading.value vp then
    ScreeningVerdict.CLEAN
  else if RatPos.le reading.value vi then
    ScreeningVerdict.PREVENTION
  else if RatPos.le reading.value cma then
    ScreeningVerdict.INVESTIGATION
  else
    ScreeningVerdict.INTERVENTION

/-- **Invariant 1 (`<LQ` Non-Detection Protection):**
    A reading flagged as `<LQ` (`belowQuantificationLimit = true`) NEVER emits a confirmed
    quantified exceedance (`PREVENTION`, `INVESTIGATION`, or `INTERVENTION`). -/
theorem below_lq_never_confirmed_exceedance
    (r : LabReading) (vp vi cma : RatPos)
    (hLq : r.belowQuantificationLimit = true) :
    isConfirmedExceedance (evaluateReading r vp vi cma) = false := by
  unfold evaluateReading
  simp only [hLq, ↓reduceIte]
  split
  · rfl
  · split <;> rfl

/-- **Invariant 2 (`<LQ` Limit Monotonicity):**
    For left-censored `<LQ` readings, a higher quantification limit never lowers the QA/QC alert rank. -/
theorem below_lq_lq_monotone
    (lq1 lq2 vp vi cma : RatPos)
    (hLe : RatPos.le lq1 lq2) :
    verdictRank (evaluateReading { value := lq1, belowQuantificationLimit := true } vp vi cma) ≤
      verdictRank (evaluateReading { value := lq2, belowQuantificationLimit := true } vp vi cma) := by
  unfold evaluateReading
  simp only [↓reduceIte]
  by_cases h1p : RatPos.le lq1 vp
  · simp only [h1p, ↓reduceIte, verdictRank]
    exact Nat.zero_le _
  · have h2p : ¬ RatPos.le lq2 vp := fun h2 => h1p (RatPos.le_trans hLe h2)
    by_cases h1i : RatPos.le lq1 vi
    · simp only [h1p, h1i, h2p, ↓reduceIte]
      split <;> simp [verdictRank]
    · have h2i : ¬ RatPos.le lq2 vi := fun h2 => h1i (RatPos.le_trans hLe h2)
      simp only [h1p, h1i, h2p, h2i, ↓reduceIte, verdictRank]
      exact Nat.le_refl _

/-- **Invariant 3 (Full 4-Tier Quantified Monotonicity):**
    For quantified detections, a higher concentration never decreases severity rank
    across `CLEAN <= PREVENTION <= INVESTIGATION <= INTERVENTION`. -/
theorem quantified_four_tier_monotone
    (c1 c2 vp vi cma : RatPos)
    (hLe : RatPos.le c1 c2) :
    verdictRank (evaluateReading { value := c1, belowQuantificationLimit := false } vp vi cma) ≤
      verdictRank (evaluateReading { value := c2, belowQuantificationLimit := false } vp vi cma) := by
  unfold evaluateReading
  simp only [Bool.false_eq_true, ↓reduceIte]
  by_cases h1p : RatPos.le c1 vp
  · simp only [h1p, ↓reduceIte]
    repeat (first | split | (simp only [verdictRank]; decide))
  · have h2p : ¬ RatPos.le c2 vp := fun h2 => h1p (RatPos.le_trans hLe h2)
    by_cases h1i : RatPos.le c1 vi
    · simp only [h1p, h1i, h2p, ↓reduceIte]
      repeat (first | split | (simp only [verdictRank]; decide))
    · have h2i : ¬ RatPos.le c2 vi := fun h2 => h1i (RatPos.le_trans hLe h2)
      by_cases h1m : RatPos.le c1 cma
      · simp only [h1p, h1i, h1m, h2p, h2i, ↓reduceIte]
        repeat (first | split | (simp only [verdictRank]; decide))
      · have h2m : ¬ RatPos.le c2 cma := fun h2 => h1m (RatPos.le_trans hLe h2)
        simp only [h1p, h1i, h1m, h2p, h2i, h2m, ↓reduceIte, verdictRank]
        exact Nat.le_refl _

/-- **Invariant 4 (Exact Interval Characterizations Using `vp <= vi <= cma`):**
    Under ordered thresholds `hVpVi : vp <= vi` and `hViCma : vi <= cma`, each of the 4 quantified
    tiers corresponds via biconditional (`<->`) to its exact mathematical interval. -/
theorem quantified_clean_iff
    (c vp vi cma : RatPos) :
    evaluateReading { value := c, belowQuantificationLimit := false } vp vi cma = ScreeningVerdict.CLEAN ↔
      RatPos.le c vp := by
  unfold evaluateReading
  simp only [Bool.false_eq_true, ↓reduceIte]
  by_cases hp : RatPos.le c vp
  · simp [hp]
  · simp only [hp, ↓reduceIte, iff_false]
    split
    · decide
    · split <;> decide

theorem quantified_prevention_iff
    (c vp vi cma : RatPos) :
    evaluateReading { value := c, belowQuantificationLimit := false } vp vi cma = ScreeningVerdict.PREVENTION ↔
      (RatPos.lt vp c ∧ RatPos.le c vi) := by
  unfold evaluateReading
  simp only [Bool.false_eq_true, ↓reduceIte]
  by_cases hp : RatPos.le c vp
  · have hNotLt : ¬ RatPos.lt vp c := by
      intro hlt
      exact (RatPos.not_le_iff_lt.mpr hlt) hp
    simp [hp, hNotLt]
  · have hLtVp : RatPos.lt vp c := RatPos.not_le_iff_lt.mp hp
    by_cases hi : RatPos.le c vi
    · simp [hp, hi, hLtVp]
    · simp only [hp, hi, ↓reduceIte, hLtVp, true_and]
      constructor
      · intro hEq
        split at hEq <;> cases hEq
      · intro hCont
        exact False.elim hCont

theorem quantified_investigation_iff
    (c vp vi cma : RatPos)
    (hVpVi : RatPos.le vp vi) :
    evaluateReading { value := c, belowQuantificationLimit := false } vp vi cma = ScreeningVerdict.INVESTIGATION ↔
      (RatPos.lt vi c ∧ RatPos.le c cma) := by
  unfold evaluateReading
  simp only [Bool.false_eq_true, ↓reduceIte]
  constructor
  · intro hEq
    by_cases hp : RatPos.le c vp
    · simp [hp] at hEq
    · by_cases hi : RatPos.le c vi
      · simp [hp, hi] at hEq
      · by_cases hm : RatPos.le c cma
        · exact ⟨RatPos.not_le_iff_lt.mp hi, hm⟩
        · simp [hp, hi, hm] at hEq
  · intro ⟨hViLt, hCmaLe⟩
    have hNotVi : ¬ RatPos.le c vi := RatPos.not_le_iff_lt.mpr hViLt
    have hNotVp : ¬ RatPos.le c vp := fun hVp => hNotVi (RatPos.le_trans hVp hVpVi)
    simp [hNotVp, hNotVi, hCmaLe]

theorem quantified_intervention_iff
    (c vp vi cma : RatPos)
    (hVpVi : RatPos.le vp vi)
    (hViCma : RatPos.le vi cma) :
    evaluateReading { value := c, belowQuantificationLimit := false } vp vi cma = ScreeningVerdict.INTERVENTION ↔
      RatPos.lt cma c := by
  unfold evaluateReading
  simp only [Bool.false_eq_true, ↓reduceIte]
  constructor
  · intro hEq
    by_cases hp : RatPos.le c vp
    · simp [hp] at hEq
    · by_cases hi : RatPos.le c vi
      · simp [hp, hi] at hEq
      · by_cases hm : RatPos.le c cma
        · simp [hp, hi, hm] at hEq
        · exact RatPos.not_le_iff_lt.mp hm
  · intro hCmaLt
    have hNotCma : ¬ RatPos.le c cma := RatPos.not_le_iff_lt.mpr hCmaLt
    have hNotVi : ¬ RatPos.le c vi := fun hVi => hNotCma (RatPos.le_trans hVi hViCma)
    have hNotVp : ¬ RatPos.le c vp := fun hVp => hNotVi (RatPos.le_trans hVp hVpVi)
    simp [hNotVp, hNotVi, hNotCma]

theorem below_lq_alert_above_vi_iff
    (lq vp vi cma : RatPos)
    (hVpVi : RatPos.le vp vi) :
    evaluateReading { value := lq, belowQuantificationLimit := true } vp vi cma =
      ScreeningVerdict.belowLqLabAlertLqAboveVi ↔ RatPos.lt vi lq := by
  unfold evaluateReading
  simp only [↓reduceIte]
  constructor
  · intro hEq
    by_cases hp : RatPos.le lq vp
    · simp [hp] at hEq
    · by_cases hi : RatPos.le lq vi
      · simp [hp, hi] at hEq
      · exact RatPos.not_le_iff_lt.mp hi
  · intro hViLt
    have hNotVi : ¬ RatPos.le lq vi := RatPos.not_le_iff_lt.mpr hViLt
    have hNotVp : ¬ RatPos.le lq vp := fun hVp => hNotVi (RatPos.le_trans hVp hVpVi)
    simp [hNotVp, hNotVi]

/-- Official groundwater intervention value (ug/L) for Toluene (CAS 108-88-3) by jurisdiction:
    CONAMA 420/2009 Annex II = 700 ug/L; CETESB DD 125/2021 = 30 ug/L. -/
def tolueneGroundwaterViUgL : Jurisdiction → RatPos
  | .conama420Federal => RatPos.ofInt 700
  | .cetesbDd125Sp    => RatPos.ofInt 30

/-- Official groundwater intervention value (ug/L) for Trichloroethene / TCE (CAS 79-01-6) by jurisdiction:
    CONAMA 420/2009 Annex II = 70 ug/L; CETESB DD 125/2021 = 4 ug/L. -/
def tceGroundwaterViUgL : Jurisdiction → RatPos
  | .conama420Federal => RatPos.ofInt 70
  | .cetesbDd125Sp    => RatPos.ofInt 4

/-- **Invariant 5 (Jurisdiction Separation Witness -- Toluene 240 ug/L):**
    At 240 ug/L groundwater Toluene, CETESB DD 125/2021 (VI = 30 ug/L) flags `INTERVENTION`
    whereas CONAMA 420/2009 (VI = 700 ug/L) remains `CLEAN`. -/
theorem toluene_240_jurisdiction_separation :
    let r : LabReading := { value := RatPos.ofInt 240, belowQuantificationLimit := false }
    let viSp := tolueneGroundwaterViUgL .cetesbDd125Sp
    let viFed := tolueneGroundwaterViUgL .conama420Federal
    evaluateReading r viSp viSp viSp = ScreeningVerdict.INTERVENTION ∧
    evaluateReading r viFed viFed viFed = ScreeningVerdict.CLEAN := by
  decide

/-- **Invariant 6 (Jurisdiction Separation Witness -- TCE 15 ug/L):**
    At 15 ug/L groundwater TCE, CETESB DD 125/2021 (VI = 4 ug/L) flags `INTERVENTION`
    whereas CONAMA 420/2009 (VI = 70 ug/L) remains `CLEAN`. -/
theorem tce_15_jurisdiction_separation :
    let r : LabReading := { value := RatPos.ofInt 15, belowQuantificationLimit := false }
    let viSp := tceGroundwaterViUgL .cetesbDd125Sp
    let viFed := tceGroundwaterViUgL .conama420Federal
    evaluateReading r viSp viSp viSp = ScreeningVerdict.INTERVENTION ∧
    evaluateReading r viFed viFed viFed = ScreeningVerdict.CLEAN := by
  decide

/-- Official residential soil prevention value (mg/kg) for Naphthalene (CAS 91-20-3):
    CONAMA 420/2009 Annex II = 0.12 mg/kg (3/25); CETESB DD 125/2021/E (DOE-SP 17/12/2021, p. 60) = 0.7 mg/kg (7/10). -/
def naphthaleneSoilVpMgKg : Jurisdiction → RatPos
  | .conama420Federal => { num := 3, denPos := 24 }
  | .cetesbDd125Sp    => { num := 7, denPos := 9 }

/-- Official residential soil intervention value (mg/kg) for Naphthalene (CAS 91-20-3):
    CONAMA 420/2009 Annex II = 60 mg/kg; CETESB DD 125/2021/E (DOE-SP 17/12/2021, p. 60) = 1.8 mg/kg (9/5). -/
def naphthaleneSoilResViMgKg : Jurisdiction → RatPos
  | .conama420Federal => RatPos.ofInt 60
  | .cetesbDd125Sp    => { num := 9, denPos := 4 }

/-- Official industrial soil prevention value (mg/kg) for Toluene (CAS 108-88-3):
    CONAMA 420/2009 Annex II = 0.14 mg/kg (7/50); CETESB DD 125/2021/E (DOE-SP 17/12/2021, p. 60) = 0.9 mg/kg (9/10). -/
def tolueneSoilVpMgKg : Jurisdiction → RatPos
  | .conama420Federal => { num := 7, denPos := 49 }
  | .cetesbDd125Sp    => { num := 9, denPos := 9 }

/-- Official industrial soil intervention value (mg/kg) for Toluene (CAS 108-88-3):
    CONAMA 420/2009 Annex II = 75 mg/kg; CETESB DD 125/2021/E (DOE-SP 17/12/2021, p. 60) = 80 mg/kg. -/
def tolueneSoilIndViMgKg : Jurisdiction → RatPos
  | .conama420Federal => RatPos.ofInt 75
  | .cetesbDd125Sp    => RatPos.ofInt 80

/-- **Invariant 7 (Statutory Soil Witness -- Naphthalene 10 mg/kg Residential Soil):**
    At 10 mg/kg residential soil Naphthalene, CETESB DD 125/2021/E (VP = 0.7, VI = 1.8 mg/kg)
    flags `INTERVENTION` (`10 > 1.8`, 5.56x VI), whereas CONAMA 420/2009 (VP = 0.12, VI = 60 mg/kg)
    classifies `PREVENTION` (`0.12 < 10 <= 60`, VP alert below VI). -/
theorem naphthalene_10_soil_res_cetesb_intervention :
    let r : LabReading := { value := RatPos.ofInt 10, belowQuantificationLimit := false }
    let vpSp := naphthaleneSoilVpMgKg .cetesbDd125Sp
    let viSp := naphthaleneSoilResViMgKg .cetesbDd125Sp
    let vpFed := naphthaleneSoilVpMgKg .conama420Federal
    let viFed := naphthaleneSoilResViMgKg .conama420Federal
    evaluateReading r vpSp viSp viSp = ScreeningVerdict.INTERVENTION ∧
    evaluateReading r vpFed viFed viFed = ScreeningVerdict.PREVENTION := by
  decide

/-- **Invariant 8 (Statutory Soil Witness -- Toluene 50 mg/kg Industrial Soil):**
    At 50 mg/kg industrial soil Toluene under CETESB DD 125/2021/E (VP = 0.9, VI = 80 mg/kg),
    `0.9 < 50 <= 80` yields `PREVENTION` (alert above VP) rather than `INTERVENTION`. -/
theorem toluene_50_soil_ind_cetesb_below_vi :
    let r : LabReading := { value := RatPos.ofInt 50, belowQuantificationLimit := false }
    let vpSp := tolueneSoilVpMgKg .cetesbDd125Sp
    let viSp := tolueneSoilIndViMgKg .cetesbDd125Sp
    evaluateReading r vpSp viSp viSp = ScreeningVerdict.PREVENTION ∧
    evaluateReading r vpSp viSp viSp ≠ ScreeningVerdict.INTERVENTION := by
  decide

end EcbytsZero.Conama420Cetesb125
