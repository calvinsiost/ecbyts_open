/-!
  AGPL-3.0-only -- Ecbyts Zero Formal Safety & Conservation Specification
  Toolchain: leanprover/lean4:v4.36.0 (Pure Lean 4 Core, zero external dependencies, zero sorry)
  Scope:
    1. VERID Dry-Run Compartment Protocol (capacity bounds, exact femtogram solute conservation,
       zero-flow immobility, and transfer monotonicity in requested volume)
    2. 1-Lipschitz SDF Sphere-Tracing Clearance Preservation, Biconditional Scene Union Lower Bound,
       and Closure of 1-Lipschitz Functions Under Minimum (Scene Union)
    3. Subadditive Prophet Dispatcher Synergy (shared-zone mobilization discount)
    4. Finite-Grid Minimax Weak Duality over arbitrary non-empty finite lists and payoffs
  Governance Notice: Mechanical proofs pre-screen physical invariants and conservation;
  mandatory human judgment by a licensed Technical Responsible (RT) is always required.
-/

namespace EcbytsZero.TwinConservation

/-! ## 1. VERID Dry-Run Exact Compartment Mass & Volume Conservation -/

/-- Compartment state in exact integer volume units and femtogram solute mass. -/
structure VeridCompartment where
  volume : Nat
  capacity : Nat
  soluteFg : Nat
  deriving DecidableEq, Repr

/-- Deterministic dry-run transfer outcome between source and destination compartments. -/
structure VeridDryRunOutcome where
  src : VeridCompartment
  dst : VeridCompartment
  transferredVolume : Nat
  transferredSoluteFg : Nat
  deriving DecidableEq, Repr

/-- Clamps requested transfer volume to available source volume and destination headroom. -/
def veridClampedVolume (req srcVol dstVol dstCap : Nat) : Nat :=
  Nat.min req (Nat.min srcVol (dstCap - dstVol))

/-- Exact femtogram solute partition without loss: remainder stays in source compartment. -/
def veridTransferredSolute (srcSoluteFg xferVol srcVol : Nat) : Nat :=
  if srcVol == 0 then 0
  else Nat.min srcSoluteFg ((srcSoluteFg * xferVol) / srcVol)

/-- Executes one dry-run transfer step preserving both liquid volume and femtogram solute mass. -/
def veridDryRunStep (src dst : VeridCompartment) (req : Nat) : VeridDryRunOutcome :=
  let xferVol := veridClampedVolume req src.volume dst.volume dst.capacity
  let xferMass := veridTransferredSolute src.soluteFg xferVol src.volume
  { src := { volume := src.volume - xferVol, capacity := src.capacity, soluteFg := src.soluteFg - xferMass }
    dst := { volume := dst.volume + xferVol, capacity := dst.capacity, soluteFg := dst.soluteFg + xferMass }
    transferredVolume := xferVol
    transferredSoluteFg := xferMass }

/-- Formal capacity and volume conservation bounds for VERID dry-run transfers. -/
theorem verid_dryrun_bounds
    (src dst : VeridCompartment)
    (req : Nat)
    (hSrc : src.volume <= src.capacity)
    (hDst : dst.volume <= dst.capacity) :
    (veridDryRunStep src dst req).src.volume <= src.capacity ∧
      (veridDryRunStep src dst req).dst.volume <= dst.capacity ∧
      (veridDryRunStep src dst req).transferredVolume <= req ∧
      (veridDryRunStep src dst req).src.volume + (veridDryRunStep src dst req).dst.volume =
        src.volume + dst.volume := by
  let v := veridClampedVolume req src.volume dst.volume dst.capacity
  have hAvail : v ≤ Nat.min src.volume (dst.capacity - dst.volume) := Nat.min_le_right _ _
  have hSrcLe : v ≤ src.volume := Nat.le_trans hAvail (Nat.min_le_left _ _)
  have hCapLe : v ≤ dst.capacity - dst.volume := Nat.le_trans hAvail (Nat.min_le_right _ _)
  have hReqLe : v ≤ req := Nat.min_le_left _ _
  change src.volume - v ≤ src.capacity ∧ dst.volume + v ≤ dst.capacity ∧ v ≤ req ∧
    src.volume - v + (dst.volume + v) = src.volume + dst.volume
  omega

/-- Exact femtogram solute mass conservation: zero truncation loss across any transfer ratio. -/
theorem verid_dryrun_mass_conserved
    (src dst : VeridCompartment)
    (req : Nat) :
    (veridDryRunStep src dst req).src.soluteFg +
      (veridDryRunStep src dst req).dst.soluteFg =
      src.soluteFg + dst.soluteFg := by
  let m := veridTransferredSolute src.soluteFg (veridClampedVolume req src.volume dst.volume dst.capacity) src.volume
  have hMass : m ≤ src.soluteFg := by
    dsimp only [m, veridTransferredSolute]
    split
    · exact Nat.zero_le _
    · exact Nat.min_le_left _ _
  change src.soluteFg - m + (dst.soluteFg + m) = src.soluteFg + dst.soluteFg
  omega

/-- Zero-flow immobility: requesting zero volume leaves both compartments identically unchanged. -/
theorem verid_dryrun_zero_req_immobile
    (src dst : VeridCompartment) :
    (veridDryRunStep src dst 0).src = src ∧
      (veridDryRunStep src dst 0).dst = dst ∧
      (veridDryRunStep src dst 0).transferredVolume = 0 ∧
      (veridDryRunStep src dst 0).transferredSoluteFg = 0 := by
  unfold veridDryRunStep veridClampedVolume veridTransferredSolute
  have hMinZero : Nat.min 0 (Nat.min src.volume (dst.capacity - dst.volume)) = 0 := by
    simp [Nat.min_def]
  simp [hMinZero]

/-- Zero-solute immobility: a solute-free source compartment transfers zero solute for any request. -/
theorem verid_dryrun_zero_solute_immobile
    (src dst : VeridCompartment)
    (req : Nat)
    (hZeroSolute : src.soluteFg = 0) :
    (veridDryRunStep src dst req).transferredSoluteFg = 0 ∧
      (veridDryRunStep src dst req).src.soluteFg = 0 ∧
      (veridDryRunStep src dst req).dst.soluteFg = dst.soluteFg := by
  unfold veridDryRunStep veridTransferredSolute
  simp only [hZeroSolute, Nat.zero_mul, Nat.zero_div, Nat.min_def]
  split <;> simp

/-- Transfer monotonicity: a larger requested transfer never reduces transferred volume or solute mass. -/
theorem verid_dryrun_transfer_monotone_in_req
    (src dst : VeridCompartment)
    (req1 req2 : Nat)
    (hReq : req1 <= req2) :
    (veridDryRunStep src dst req1).transferredVolume <= (veridDryRunStep src dst req2).transferredVolume ∧
      (veridDryRunStep src dst req1).transferredSoluteFg <= (veridDryRunStep src dst req2).transferredSoluteFg := by
  have hVol : veridClampedVolume req1 src.volume dst.volume dst.capacity <=
      veridClampedVolume req2 src.volume dst.volume dst.capacity := by
    unfold veridClampedVolume
    exact Nat.le_min.mpr ⟨Nat.le_trans (Nat.min_le_left _ _) hReq, Nat.min_le_right _ _⟩
  refine ⟨hVol, ?_⟩
  unfold veridDryRunStep veridTransferredSolute
  dsimp only
  split
  · exact Nat.le_refl 0
  · have hMul :
        src.soluteFg * veridClampedVolume req1 src.volume dst.volume dst.capacity <=
        src.soluteFg * veridClampedVolume req2 src.volume dst.volume dst.capacity :=
      Nat.mul_le_mul_left src.soluteFg hVol
    have hDiv :
        (src.soluteFg * veridClampedVolume req1 src.volume dst.volume dst.capacity) / src.volume <=
        (src.soluteFg * veridClampedVolume req2 src.volume dst.volume dst.capacity) / src.volume :=
      Nat.div_le_div_right hMul
    exact Nat.le_min.mpr ⟨Nat.min_le_left _ _, Nat.le_trans (Nat.min_le_right _ _) hDiv⟩

/-! ## 2. 1-Lipschitz SDF Sphere-Tracing Clearance & Union Closure -/

/-- Absolute distance in integer millimeters along a parameterized ray. -/
def absDiffInt (a b : Int) : Int :=
  if a <= b then b - a else a - b

/-- Excess safe sphere-tracing step preserving `minClearanceMm` everywhere on the segment. -/
def sdfSafeStepMm (sdfAtP minClearanceMm : Int) : Int :=
  if minClearanceMm <= sdfAtP then sdfAtP - minClearanceMm else 0

/-- 1-Lipschitz sphere-tracing soundness: stepping by `<= sdf(p) - minClearanceMm` preserves clearance. -/
theorem sdf_step_preserves_clearance
    (sdf : Int -> Int)
    (p q minClearanceMm : Int)
    (hLip : ∀ x y : Int, sdf x - sdf y <= absDiffInt x y)
    (hSafeP : minClearanceMm <= sdf p)
    (hStep : absDiffInt p q <= sdfSafeStepMm (sdf p) minClearanceMm) :
    minClearanceMm <= sdf q := by
  have hBound : sdf p - sdf q <= absDiffInt p q := hLip p q
  unfold sdfSafeStepMm at hStep
  simp only [hSafeP, ↓reduceIte] at hStep
  omega

/-- Union of two obstacles represented as minimum signed distance. -/
def sdfSceneUnion2 (d1 d2 : Int) : Int :=
  if d1 <= d2 then d1 else d2

/-- Biconditional scene union bound: union preserves clearance iff BOTH obstacles preserve clearance. -/
theorem sdf_union_preserves_lower_bound
    (d1 d2 minClearanceMm : Int) :
    minClearanceMm <= sdfSceneUnion2 d1 d2 ↔
      (minClearanceMm <= d1 ∧ minClearanceMm <= d2) := by
  unfold sdfSceneUnion2
  constructor
  · intro h
    split at h <;> omega
  · intro ⟨h1, h2⟩
    split <;> omega

/-- Pointwise 1-Lipschitz preservation of `min` (`sdfSceneUnion2`) under any bound `d`. -/
theorem sdf_union_preserves_lipschitz_bound
    (f g : Int -> Int)
    (x y d : Int)
    (hf : absDiffInt (f x) (f y) <= d)
    (hg : absDiffInt (g x) (g y) <= d) :
    absDiffInt (sdfSceneUnion2 (f x) (g x)) (sdfSceneUnion2 (f y) (g y)) <= d := by
  have hf1 : f x - f y <= d := by unfold absDiffInt at hf; split at hf <;> omega
  have hf2 : f y - f x <= d := by unfold absDiffInt at hf; split at hf <;> omega
  have hg1 : g x - g y <= d := by unfold absDiffInt at hg; split at hg <;> omega
  have hg2 : g y - g x <= d := by unfold absDiffInt at hg; split at hg <;> omega
  unfold absDiffInt sdfSceneUnion2
  by_cases h1 : f x <= g x
  · by_cases h2 : f y <= g y
    · simp only [h1, h2, ↓reduceIte]; split <;> omega
    · simp only [h1, h2, ↓reduceIte]; split <;> omega
  · by_cases h2 : f y <= g y
    · simp only [h1, h2, ↓reduceIte]; split <;> omega
    · simp only [h1, h2, ↓reduceIte]; split <;> omega

/-- Functional closure: the minimum (scene union) of two 1-Lipschitz SDFs is 1-Lipschitz. -/
theorem sdf_union_preserves_1_lipschitz
    (f g : Int -> Int)
    (hf : ∀ x y : Int, absDiffInt (f x) (f y) <= absDiffInt x y)
    (hg : ∀ x y : Int, absDiffInt (g x) (g y) <= absDiffInt x y) :
    ∀ x y : Int,
      absDiffInt (sdfSceneUnion2 (f x) (g x)) (sdfSceneUnion2 (f y) (g y)) <= absDiffInt x y := by
  intro x y
  exact sdf_union_preserves_lipschitz_bound f g x y (absDiffInt x y) (hf x y) (hg x y)

/-! ## 3. Subadditive Prophet Dispatcher Synergy -/

/-- Effective mobilization cost in integer cents with shared-zone discount in basis points. -/
def effectiveMobilizationCents (baseMob discountBps : Nat) (zoneAlreadyActive : Bool) : Nat :=
  if zoneAlreadyActive then
    baseMob - Nat.min baseMob ((baseMob * discountBps) / 10000)
  else
    baseMob

/-- Total task dispatch cost combining standalone execution and effective zone mobilization. -/
def effectiveDispatchCostCents (standalone baseMob discountBps : Nat) (zoneAlreadyActive : Bool) : Nat :=
  standalone + effectiveMobilizationCents baseMob discountBps zoneAlreadyActive

/-- Shared mobilization in an already active zone never increases cost (subadditivity). -/
theorem prophet_synergy_subadditive
    (standalone baseMob discountBps : Nat) :
    effectiveDispatchCostCents standalone baseMob discountBps true <=
      effectiveDispatchCostCents standalone baseMob discountBps false := by
  unfold effectiveDispatchCostCents effectiveMobilizationCents
  simp

/-! ## 4. Finite-Grid Minimax Weak Duality -/

/-- Exact integer maximum of two values. -/
def maxInt (a b : Int) : Int :=
  if a <= b then b else a

/-- Exact integer minimum of two values. -/
def minInt (a b : Int) : Int :=
  if a <= b then a else b

/-- Maximum of `f` over a non-empty list `x0 :: xs`. -/
def maxOverAux {α : Type} (f : α -> Int) : α -> List α -> Int
  | x, []       => f x
  | x, x' :: xs => maxInt (f x) (maxOverAux f x' xs)

/-- Minimum of `g` over a non-empty list `y0 :: ys`. -/
def minOverAux {β : Type} (g : β -> Int) : β -> List β -> Int
  | y, []       => g y
  | y, y' :: ys => minInt (g y) (minOverAux g y' ys)

/-- Maximum of `f` over a finite list (returns 0 on empty list). -/
def maxOver {α : Type} (xs : List α) (f : α -> Int) : Int :=
  match xs with
  | []      => 0
  | x :: xs => maxOverAux f x xs

/-- Minimum of `g` over a finite list (returns 0 on empty list). -/
def minOver {β : Type} (ys : List β) (g : β -> Int) : Int :=
  match ys with
  | []      => 0
  | y :: ys => minOverAux g y ys

theorem le_maxOverAux {α : Type} (f : α -> Int) :
    ∀ (x0 : α) (xs : List α) (a : α), (a = x0 ∨ a ∈ xs) -> f a <= maxOverAux f x0 xs
  | x0, [], a, h => by
      cases h with
      | inl hEq => rw [hEq]; unfold maxOverAux; omega
      | inr hMem => cases hMem
  | x0, x' :: xs, a, h => by
      unfold maxOverAux maxInt
      cases h with
      | inl hEq =>
          rw [hEq]
          split <;> omega
      | inr hMem =>
          have hSub : a = x' ∨ a ∈ xs := by
            cases hMem with
            | head => exact Or.inl rfl
            | tail _ ht => exact Or.inr ht
          have hRec := le_maxOverAux f x' xs a hSub
          split <;> omega

theorem maxOverAux_le {α : Type} (f : α -> Int) (u : Int) :
    ∀ (x0 : α) (xs : List α), (∀ a, (a = x0 ∨ a ∈ xs) -> f a <= u) -> maxOverAux f x0 xs <= u
  | x0, [], h => by
      unfold maxOverAux
      exact h x0 (Or.inl rfl)
  | x0, x' :: xs, h => by
      unfold maxOverAux maxInt
      have h0 : f x0 <= u := h x0 (Or.inl rfl)
      have hTail : maxOverAux f x' xs <= u :=
        maxOverAux_le f u x' xs (fun a ha => by
          apply h a
          cases ha with
          | inl hEq => rw [hEq]; exact Or.inr (List.Mem.head _)
          | inr hMem => exact Or.inr (List.Mem.tail _ hMem))
      split <;> omega

theorem minOverAux_le {β : Type} (g : β -> Int) :
    ∀ (y0 : β) (ys : List β) (b : β), (b = y0 ∨ b ∈ ys) -> minOverAux g y0 ys <= g b
  | y0, [], b, h => by
      cases h with
      | inl hEq => rw [hEq]; unfold minOverAux; omega
      | inr hMem => cases hMem
  | y0, y' :: ys, b, h => by
      unfold minOverAux minInt
      cases h with
      | inl hEq =>
          rw [hEq]
          split <;> omega
      | inr hMem =>
          have hSub : b = y' ∨ b ∈ ys := by
            cases hMem with
            | head => exact Or.inl rfl
            | tail _ ht => exact Or.inr ht
          have hRec := minOverAux_le g y' ys b hSub
          split <;> omega

theorem le_minOverAux {β : Type} (g : β -> Int) (l : Int) :
    ∀ (y0 : β) (ys : List β), (∀ b, (b = y0 ∨ b ∈ ys) -> l <= g b) -> l <= minOverAux g y0 ys
  | y0, [], h => by
      unfold minOverAux
      exact h y0 (Or.inl rfl)
  | y0, y' :: ys, h => by
      unfold minOverAux minInt
      have h0 : l <= g y0 := h y0 (Or.inl rfl)
      have hTail : l <= minOverAux g y' ys :=
        le_minOverAux g l y' ys (fun b hb => by
          apply h b
          cases hb with
          | inl hEq => rw [hEq]; exact Or.inr (List.Mem.head _)
          | inr hMem => exact Or.inr (List.Mem.tail _ hMem))
      split <;> omega

/-- Finite-grid Minimax Weak Duality: for ANY non-empty finite action lists `xs`, `ys`
    and ANY integer payoff function `f : α -> β -> Int`,
    `max_{x ∈ xs} min_{y ∈ ys} f(x, y) <= min_{y ∈ ys} max_{x ∈ xs} f(x, y)`. -/
theorem minimax_weak_duality
    {α β : Type}
    (xs : List α) (ys : List β)
    (hx : xs ≠ []) (hy : ys ≠ [])
    (f : α -> β -> Int) :
    maxOver xs (fun x => minOver ys (f x)) <=
      minOver ys (fun y => maxOver xs (fun x => f x y)) := by
  cases xs with
  | nil => exact False.elim (hx rfl)
  | cons x0 xs =>
      cases ys with
      | nil => exact False.elim (hy rfl)
      | cons y0 ys =>
          unfold maxOver minOver
          apply le_minOverAux
          intro y hyMem
          apply maxOverAux_le
          intro x hxMem
          exact Int.le_trans
            (minOverAux_le (f x) y0 ys y hyMem)
            (le_maxOverAux (fun a => f a y) x0 xs x hxMem)

end EcbytsZero.TwinConservation
