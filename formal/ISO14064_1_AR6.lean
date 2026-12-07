/-!
  AGPL-3.0-only -- Ecbyts Zero Formal Specification for ABNT NBR ISO 14064-1:2022 + IPCC AR6
  Toolchain: leanprover/lean4:v4.36.0 (Pure Lean 4 Core, zero external dependencies, zero sorry)

  Deterministic formalization of greenhouse gas accounting equations, IPCC AR6 (100-year GWP)
  factors (Table 7.15, including c-C3F6 = 9200), Brazilian mandatory biofuel blend partitioning
  (EPE BEN / ANP E30-E32 & B15), MCTI SIRENE SIN electricity dual-reporting (location-based vs
  market-based without double counting), biogenic CO2 separation, stationary combustion
  non-negativity & monotonicity, and exact additivity of emission vectors.

  Characteristics of this formal kernel:
  * Zero external dependencies (compiles strictly with Lean 4 core `Init`).
  * Exact rational arithmetic (`Q`) with an embedded proof of strictly positive denominator.
  * Zero `sorry` and zero custom `axiom`: every regulatory and forensic theorem is kernel-checked.
-/

namespace EcbytsZero.ISO14064_1_AR6

/-! ## 1. Exact Rational Arithmetic (`Q`) -/

/-- Exact rational number with embedded proof of strictly positive denominator. -/
structure Q where
  num : Int
  den : Int
  den_pos : 0 < den

namespace Q

def ofInt (n : Int) : Q := ⟨n, 1, by omega⟩

def mkPos (n d : Int) (hd : 0 < d := by omega) : Q := ⟨n, d, hd⟩

def zero : Q := ofInt 0
def one  : Q := ofInt 1

def add (a b : Q) : Q :=
  ⟨a.num * b.den + b.num * a.den, a.den * b.den, Int.mul_pos a.den_pos b.den_pos⟩

def sub (a b : Q) : Q :=
  ⟨a.num * b.den - b.num * a.den, a.den * b.den, Int.mul_pos a.den_pos b.den_pos⟩

def neg (a : Q) : Q :=
  ⟨-a.num, a.den, a.den_pos⟩

def mul (a b : Q) : Q :=
  ⟨a.num * b.num, a.den * b.den, Int.mul_pos a.den_pos b.den_pos⟩

def divPos (a b : Q) (hb : 0 < b.num) : Q :=
  ⟨a.num * b.den, a.den * b.num, Int.mul_pos a.den_pos hb⟩

instance : Add Q := ⟨add⟩
instance : Sub Q := ⟨sub⟩
instance : Neg Q := ⟨neg⟩
instance : Mul Q := ⟨mul⟩

/-- Mathematical equivalence between rational fractions (`a.num * b.den = b.num * a.den`). -/
def eqv (a b : Q) : Prop := a.num * b.den = b.num * a.den

infix:50 " ≈ " => eqv

/-- Exact rational non-strict order (`a <= b`). -/
def le (a b : Q) : Prop := a.num * b.den ≤ b.num * a.den

/-- Exact rational strict order (`a < b`). -/
def lt (a b : Q) : Prop := a.num * b.den < b.num * a.den

def nonneg (a : Q) : Prop := 0 ≤ a.num
def pos (a : Q) : Prop := 0 < a.num

instance : DecidableRel eqv := fun a b => inferInstanceAs (Decidable (a.num * b.den = b.num * a.den))
instance : DecidableRel le := fun a b => inferInstanceAs (Decidable (a.num * b.den ≤ b.num * a.den))
instance : DecidableRel lt := fun a b => inferInstanceAs (Decidable (a.num * b.den < b.num * a.den))
instance (a : Q) : Decidable a.nonneg := inferInstanceAs (Decidable (0 ≤ a.num))
instance (a : Q) : Decidable a.pos := inferInstanceAs (Decidable (0 < a.num))

/-- Clamps negative values to zero (equivalent to `max(0, x)`). -/
def maxZero (a : Q) : Q :=
  if 0 ≤ a.num then a else zero

/-- Extracts the negative part as a non-negative magnitude (`max(0, -x)`). -/
def negPart (a : Q) : Q :=
  if a.num < 0 then neg a else zero

def sum : List Q → Q
  | []      => zero
  | x :: xs => x + sum xs

theorem nonneg_of_pos {a : Q} (h : a.pos) : a.nonneg :=
  Int.le_of_lt h

theorem le_refl (a : Q) : a.le a :=
  Int.le_refl _

theorem add_nonneg {a b : Q} (ha : a.nonneg) (hb : b.nonneg) : (a + b).nonneg :=
  Int.add_nonneg
    (Int.mul_nonneg ha (Int.le_of_lt b.den_pos))
    (Int.mul_nonneg hb (Int.le_of_lt a.den_pos))

theorem mul_nonneg {a b : Q} (ha : a.nonneg) (hb : b.nonneg) : (a * b).nonneg :=
  Int.mul_nonneg ha hb

theorem divPos_nonneg {a b : Q} (ha : a.nonneg) (hb : 0 < b.num) :
    (divPos a b hb).nonneg :=
  Int.mul_nonneg ha (Int.le_of_lt b.den_pos)

theorem sub_nonneg_of_le {a b : Q} (hab : a.le b) : (b - a).nonneg := by
  unfold nonneg
  change 0 ≤ b.num * a.den - a.num * b.den
  unfold le at hab
  omega

theorem one_sub_nonneg {p : Q} (hp : p.le one) : (one - p).nonneg :=
  sub_nonneg_of_le hp

theorem maxZero_nonneg (a : Q) : (maxZero a).nonneg := by
  unfold maxZero nonneg
  split
  · assumption
  · exact Int.le_refl 0

theorem negPart_nonneg (a : Q) : (negPart a).nonneg := by
  unfold negPart nonneg neg
  split
  · rename_i h
    dsimp only
    omega
  · exact Int.le_refl 0

theorem sum_nonneg : ∀ (xs : List Q), (∀ x ∈ xs, x.nonneg) → (sum xs).nonneg
  | [], _ => Int.le_refl 0
  | x :: xs, h =>
      add_nonneg (h x (List.Mem.head _))
        (sum_nonneg xs (fun y hy => h y (List.Mem.tail _ hy)))

theorem eqv_refl (a : Q) : a ≈ a := rfl

theorem eqv_symm {a b : Q} (h : a ≈ b) : b ≈ a := h.symm

theorem eqv_trans {a b c : Q} (hab : a ≈ b) (hbc : b ≈ c) : a ≈ c := by
  unfold eqv at hab hbc ⊢
  have hbNe : b.den ≠ 0 := Int.ne_of_gt b.den_pos
  have h1 : a.num * b.den * c.den = b.num * a.den * c.den := congrArg (· * c.den) hab
  have h2 : b.num * c.den * a.den = c.num * b.den * a.den := congrArg (· * a.den) hbc
  have hMid : b.num * a.den * c.den = b.num * c.den * a.den := by
    rw [Int.mul_assoc, Int.mul_comm a.den c.den, ← Int.mul_assoc]
  have hLeft : a.num * c.den * b.den = a.num * b.den * c.den := by
    rw [Int.mul_assoc, Int.mul_comm c.den b.den, ← Int.mul_assoc]
  have hRight : c.num * a.den * b.den = c.num * b.den * a.den := by
    rw [Int.mul_assoc, Int.mul_comm a.den b.den, ← Int.mul_assoc]
  have hEq : a.num * c.den * b.den = c.num * a.den * b.den := by
    rw [hLeft, hRight, h1, hMid, h2]
  exact Int.eq_of_mul_eq_mul_right hbNe hEq

theorem add_comm_eqv (a b : Q) : a + b ≈ b + a := by
  unfold eqv
  change (a.num * b.den + b.num * a.den) * (b.den * a.den) =
         (b.num * a.den + a.num * b.den) * (a.den * b.den)
  rw [Int.add_comm (a.num * b.den) (b.num * a.den), Int.mul_comm b.den a.den]

theorem add_zero_eqv (a : Q) : a + zero ≈ a := by
  unfold eqv
  change (a.num * 1 + 0 * a.den) * a.den = a.num * (a.den * 1)
  simp

theorem zero_add_eqv (a : Q) : zero + a ≈ a :=
  eqv_trans (add_comm_eqv zero a) (add_zero_eqv a)

theorem add_assoc_eqv (a b c : Q) : (a + b) + c ≈ a + (b + c) := by
  unfold eqv
  change ((a.num * b.den + b.num * a.den) * c.den + c.num * (a.den * b.den)) * (a.den * (b.den * c.den)) =
         (a.num * (b.den * c.den) + (b.num * c.den + c.num * b.den) * a.den) * ((a.den * b.den) * c.den)
  have hDen : a.den * (b.den * c.den) = (a.den * b.den) * c.den := (Int.mul_assoc a.den b.den c.den).symm
  rw [hDen]
  congr 1
  rw [Int.add_mul, Int.add_mul]
  have h1 : a.num * b.den * c.den = a.num * (b.den * c.den) := Int.mul_assoc ..
  have h2 : b.num * a.den * c.den = b.num * c.den * a.den := by
    rw [Int.mul_assoc, Int.mul_comm a.den c.den, ← Int.mul_assoc]
  have h3 : c.num * (a.den * b.den) = c.num * b.den * a.den := by
    rw [Int.mul_comm a.den b.den, ← Int.mul_assoc]
  rw [h1, h2, h3, Int.add_assoc]

theorem add_eqv_add {a1 a2 b1 b2 : Q} (ha : a1 ≈ a2) (hb : b1 ≈ b2) :
    a1 + b1 ≈ a2 + b2 := by
  unfold eqv at ha hb ⊢
  change (a1.num * b1.den + b1.num * a1.den) * (a2.den * b2.den) =
         (a2.num * b2.den + b2.num * a2.den) * (a1.den * b1.den)
  rw [Int.add_mul, Int.add_mul]
  have hA : (a1.num * b1.den) * (a2.den * b2.den) = (a2.num * b2.den) * (a1.den * b1.den) := by
    have hL : (a1.num * b1.den) * (a2.den * b2.den) = (a1.num * a2.den) * (b1.den * b2.den) := by
      calc
        (a1.num * b1.den) * (a2.den * b2.den)
            = a1.num * (b1.den * (a2.den * b2.den)) := Int.mul_assoc ..
        _ = a1.num * ((b1.den * a2.den) * b2.den) := by rw [Int.mul_assoc b1.den a2.den b2.den]
        _ = a1.num * ((a2.den * b1.den) * b2.den) := by rw [Int.mul_comm b1.den a2.den]
        _ = a1.num * (a2.den * (b1.den * b2.den)) := by rw [Int.mul_assoc a2.den b1.den b2.den]
        _ = (a1.num * a2.den) * (b1.den * b2.den) := (Int.mul_assoc ..).symm
    have hR : (a2.num * b2.den) * (a1.den * b1.den) = (a2.num * a1.den) * (b1.den * b2.den) := by
      calc
        (a2.num * b2.den) * (a1.den * b1.den)
            = a2.num * (b2.den * (a1.den * b1.den)) := Int.mul_assoc ..
        _ = a2.num * ((b2.den * a1.den) * b1.den) := by rw [Int.mul_assoc b2.den a1.den b1.den]
        _ = a2.num * ((a1.den * b2.den) * b1.den) := by rw [Int.mul_comm b2.den a1.den]
        _ = a2.num * (a1.den * (b2.den * b1.den)) := by rw [Int.mul_assoc a1.den b2.den b1.den]
        _ = a2.num * (a1.den * (b1.den * b2.den)) := by rw [Int.mul_comm b2.den b1.den]
        _ = (a2.num * a1.den) * (b1.den * b2.den) := (Int.mul_assoc ..).symm
    rw [hL, hR, ha]
  have hB : (b1.num * a1.den) * (a2.den * b2.den) = (b2.num * a2.den) * (a1.den * b1.den) := by
    have hL : (b1.num * a1.den) * (a2.den * b2.den) = (b1.num * b2.den) * (a1.den * a2.den) := by
      calc
        (b1.num * a1.den) * (a2.den * b2.den)
            = b1.num * (a1.den * (a2.den * b2.den)) := Int.mul_assoc ..
        _ = b1.num * ((a1.den * a2.den) * b2.den) := by rw [Int.mul_assoc a1.den a2.den b2.den]
        _ = b1.num * (b2.den * (a1.den * a2.den)) := by rw [Int.mul_comm (a1.den * a2.den) b2.den]
        _ = (b1.num * b2.den) * (a1.den * a2.den) := (Int.mul_assoc ..).symm
    have hR : (b2.num * a2.den) * (a1.den * b1.den) = (b2.num * b1.den) * (a1.den * a2.den) := by
      calc
        (b2.num * a2.den) * (a1.den * b1.den)
            = b2.num * (a2.den * (a1.den * b1.den)) := Int.mul_assoc ..
        _ = b2.num * ((a2.den * a1.den) * b1.den) := by rw [Int.mul_assoc a2.den a1.den b1.den]
        _ = b2.num * ((a1.den * a2.den) * b1.den) := by rw [Int.mul_comm a2.den a1.den]
        _ = b2.num * (b1.den * (a1.den * a2.den)) := by rw [Int.mul_comm (a1.den * a2.den) b1.den]
        _ = (b2.num * b1.den) * (a1.den * a2.den) := (Int.mul_assoc ..).symm
    rw [hL, hR, hb]
  rw [hA, hB]

theorem add_mul_eqv (a b k : Q) : (a + b) * k ≈ a * k + b * k := by
  unfold eqv
  change ((a.num * b.den + b.num * a.den) * k.num) * ((a.den * k.den) * (b.den * k.den)) =
         ((a.num * k.num) * (b.den * k.den) + (b.num * k.num) * (a.den * k.den)) * ((a.den * b.den) * k.den)
  rw [Int.add_mul, Int.add_mul, Int.add_mul]
  have h1 :
      a.num * b.den * k.num * (a.den * k.den * (b.den * k.den)) =
      a.num * k.num * (b.den * k.den) * (a.den * b.den * k.den) := by
    have hA : a.num * b.den * k.num = a.num * k.num * b.den := by
      rw [Int.mul_assoc, Int.mul_comm b.den k.num, ← Int.mul_assoc]
    rw [hA]
    calc
      a.num * k.num * b.den * (a.den * k.den * (b.den * k.den))
          = (a.num * k.num) * (b.den * (a.den * k.den * (b.den * k.den))) := Int.mul_assoc ..
      _ = (a.num * k.num) * ((b.den * k.den) * (a.den * b.den * k.den)) := by
            congr 1
            calc
              b.den * (a.den * k.den * (b.den * k.den))
                  = b.den * ((b.den * k.den) * (a.den * k.den)) := by rw [Int.mul_comm (a.den * k.den) (b.den * k.den)]
              _ = (b.den * (b.den * k.den)) * (a.den * k.den) := (Int.mul_assoc ..).symm
              _ = ((b.den * k.den) * b.den) * (a.den * k.den) := by rw [Int.mul_comm b.den (b.den * k.den)]
              _ = (b.den * k.den) * (b.den * (a.den * k.den)) := Int.mul_assoc ..
              _ = (b.den * k.den) * ((b.den * a.den) * k.den) := by rw [Int.mul_assoc b.den a.den k.den]
              _ = (b.den * k.den) * ((a.den * b.den) * k.den) := by rw [Int.mul_comm b.den a.den]
      _ = a.num * k.num * (b.den * k.den) * (a.den * b.den * k.den) := (Int.mul_assoc ..).symm
  have h2 :
      b.num * a.den * k.num * (a.den * k.den * (b.den * k.den)) =
      b.num * k.num * (a.den * k.den) * (a.den * b.den * k.den) := by
    have hB : b.num * a.den * k.num = b.num * k.num * a.den := by
      rw [Int.mul_assoc, Int.mul_comm a.den k.num, ← Int.mul_assoc]
    rw [hB]
    calc
      b.num * k.num * a.den * (a.den * k.den * (b.den * k.den))
          = (b.num * k.num) * (a.den * (a.den * k.den * (b.den * k.den))) := Int.mul_assoc ..
      _ = (b.num * k.num) * ((a.den * k.den) * (a.den * b.den * k.den)) := by
            congr 1
            calc
              a.den * (a.den * k.den * (b.den * k.den))
                  = (a.den * (a.den * k.den)) * (b.den * k.den) := (Int.mul_assoc ..).symm
              _ = ((a.den * k.den) * a.den) * (b.den * k.den) := by rw [Int.mul_comm a.den (a.den * k.den)]
              _ = (a.den * k.den) * (a.den * (b.den * k.den)) := Int.mul_assoc ..
              _ = (a.den * k.den) * ((a.den * b.den) * k.den) := by rw [Int.mul_assoc a.den b.den k.den]
      _ = b.num * k.num * (a.den * k.den) * (a.den * b.den * k.den) := (Int.mul_assoc ..).symm
  rw [h1, h2]

theorem add_interchange_eqv (a b c d : Q) : (a + b) + (c + d) ≈ (a + c) + (b + d) := by
  have h1 : (a + b) + (c + d) ≈ a + (b + (c + d)) := add_assoc_eqv a b (c + d)
  have h2 : b + (c + d) ≈ (b + c) + d := eqv_symm (add_assoc_eqv b c d)
  have h3 : (b + c) + d ≈ (c + b) + d := add_eqv_add (add_comm_eqv b c) (eqv_refl d)
  have h4 : (c + b) + d ≈ c + (b + d) := add_assoc_eqv c b d
  have hMid : a + (b + (c + d)) ≈ a + (c + (b + d)) :=
    add_eqv_add (eqv_refl a) (eqv_trans h2 (eqv_trans h3 h4))
  have h5 : a + (c + (b + d)) ≈ (a + c) + (b + d) := eqv_symm (add_assoc_eqv a c (b + d))
  exact eqv_trans h1 (eqv_trans hMid h5)

theorem sum_append_eqv : ∀ (xs ys : List Q), sum (xs ++ ys) ≈ sum xs + sum ys
  | [], ys => eqv_symm (zero_add_eqv (sum ys))
  | x :: xs, ys => by
      simp only [List.cons_append, sum]
      exact eqv_trans
        (add_eqv_add (eqv_refl x) (sum_append_eqv xs ys))
        (eqv_symm (add_assoc_eqv x (sum xs) (sum ys)))

/-- Linear blend partition conservation: `x * (1 - p) + x * p ≈ x`. -/
theorem partition_conserves (x p : Q) :
    (x * (one - p)) + (x * p) ≈ x := by
  unfold eqv
  change ((x.num * (1 * p.den - p.num * 1)) * (x.den * p.den) +
          (x.num * p.num) * (x.den * (1 * p.den))) * x.den =
         x.num * ((x.den * (1 * p.den)) * (x.den * p.den))
  have h1 : 1 * p.den = p.den := Int.one_mul p.den
  have h2 : p.num * 1 = p.num := Int.mul_one p.num
  rw [h1, h2]
  have hdist :
      (x.num * (p.den - p.num)) * (x.den * p.den) + (x.num * p.num) * (x.den * p.den) =
      (x.num * (p.den - p.num) + x.num * p.num) * (x.den * p.den) :=
    (Int.add_mul (x.num * (p.den - p.num)) (x.num * p.num) (x.den * p.den)).symm
  rw [hdist]
  have hfac : x.num * (p.den - p.num) + x.num * p.num = x.num * p.den := by
    rw [← Int.mul_add]
    have hsub : (p.den - p.num) + p.num = p.den := by omega
    rw [hsub]
  rw [hfac]
  calc
    (x.num * p.den) * (x.den * p.den) * x.den
        = x.num * (p.den * (x.den * p.den) * x.den) := by
          simp [Int.mul_assoc]
    _ = x.num * (x.den * p.den * (x.den * p.den)) := by
          congr 1
          calc
            p.den * (x.den * p.den) * x.den
                = (p.den * x.den) * (p.den * x.den) := by simp [Int.mul_assoc]
            _ = (x.den * p.den) * (x.den * p.den) := by rw [Int.mul_comm p.den x.den]

/-- Monotonicity of multiplication by a non-negative factor (`a <= b -> 0 <= k -> a*k <= b*k`). -/
theorem mul_le_mul_of_nonneg_right {a b k : Q} (hab : a.le b) (hk : k.nonneg) :
    (a * k).le (b * k) := by
  unfold le
  change (a.num * k.num) * (b.den * k.den) ≤ (b.num * k.num) * (a.den * k.den)
  have hpos : 0 ≤ k.num * k.den := Int.mul_nonneg hk (Int.le_of_lt k.den_pos)
  have hstep : (a.num * b.den) * (k.num * k.den) ≤ (b.num * a.den) * (k.num * k.den) :=
    Int.mul_le_mul_of_nonneg_right hab hpos
  have hlhs : (a.num * k.num) * (b.den * k.den) = (a.num * b.den) * (k.num * k.den) := by
    calc
      (a.num * k.num) * (b.den * k.den)
          = a.num * (k.num * (b.den * k.den)) := Int.mul_assoc ..
      _ = a.num * ((k.num * b.den) * k.den) := by rw [Int.mul_assoc k.num b.den k.den]
      _ = a.num * ((b.den * k.num) * k.den) := by rw [Int.mul_comm k.num b.den]
      _ = a.num * (b.den * (k.num * k.den)) := by rw [Int.mul_assoc b.den k.num k.den]
      _ = (a.num * b.den) * (k.num * k.den) := (Int.mul_assoc ..).symm
  have hrhs : (b.num * k.num) * (a.den * k.den) = (b.num * a.den) * (k.num * k.den) := by
    calc
      (b.num * k.num) * (a.den * k.den)
          = b.num * (k.num * (a.den * k.den)) := Int.mul_assoc ..
      _ = b.num * ((k.num * a.den) * k.den) := by rw [Int.mul_assoc k.num a.den k.den]
      _ = b.num * ((a.den * k.num) * k.den) := by rw [Int.mul_comm k.num a.den]
      _ = b.num * (a.den * (k.num * k.den)) := by rw [Int.mul_assoc a.den k.num k.den]
      _ = (b.num * a.den) * (k.num * k.den) := (Int.mul_assoc ..).symm
  rw [hlhs, hrhs]
  exact hstep

/-- Monotonicity of addition (`a1 <= a2 -> b1 <= b2 -> a1 + b1 <= a2 + b2`). -/
theorem add_le_add {a1 a2 b1 b2 : Q} (ha : a1.le a2) (hb : b1.le b2) :
    (a1 + b1).le (a2 + b2) := by
  unfold le at ha hb ⊢
  change (a1.num * b1.den + b1.num * a1.den) * (a2.den * b2.den) ≤
         (a2.num * b2.den + b2.num * a2.den) * (a1.den * b1.den)
  rw [Int.add_mul, Int.add_mul]
  have hbDenPos : 0 ≤ b1.den * b2.den :=
    Int.mul_nonneg (Int.le_of_lt b1.den_pos) (Int.le_of_lt b2.den_pos)
  have haDenPos : 0 ≤ a1.den * a2.den :=
    Int.mul_nonneg (Int.le_of_lt a1.den_pos) (Int.le_of_lt a2.den_pos)
  have h1 : (a1.num * a2.den) * (b1.den * b2.den) ≤ (a2.num * a1.den) * (b1.den * b2.den) :=
    Int.mul_le_mul_of_nonneg_right ha hbDenPos
  have h2 : (b1.num * b2.den) * (a1.den * a2.den) ≤ (b2.num * b1.den) * (a1.den * a2.den) :=
    Int.mul_le_mul_of_nonneg_right hb haDenPos
  have hA1 : (a1.num * b1.den) * (a2.den * b2.den) = (a1.num * a2.den) * (b1.den * b2.den) := by
    calc
      (a1.num * b1.den) * (a2.den * b2.den)
          = a1.num * (b1.den * (a2.den * b2.den)) := Int.mul_assoc ..
      _ = a1.num * ((b1.den * a2.den) * b2.den) := by rw [Int.mul_assoc b1.den a2.den b2.den]
      _ = a1.num * ((a2.den * b1.den) * b2.den) := by rw [Int.mul_comm b1.den a2.den]
      _ = a1.num * (a2.den * (b1.den * b2.den)) := by rw [Int.mul_assoc a2.den b1.den b2.den]
      _ = (a1.num * a2.den) * (b1.den * b2.den) := (Int.mul_assoc ..).symm
  have hA2 : (a2.num * b2.den) * (a1.den * b1.den) = (a2.num * a1.den) * (b1.den * b2.den) := by
    calc
      (a2.num * b2.den) * (a1.den * b1.den)
          = a2.num * (b2.den * (a1.den * b1.den)) := Int.mul_assoc ..
      _ = a2.num * ((b2.den * a1.den) * b1.den) := by rw [Int.mul_assoc b2.den a1.den b1.den]
      _ = a2.num * ((a1.den * b2.den) * b1.den) := by rw [Int.mul_comm b2.den a1.den]
      _ = a2.num * (a1.den * (b2.den * b1.den)) := by rw [Int.mul_assoc a1.den b2.den b1.den]
      _ = a2.num * (a1.den * (b1.den * b2.den)) := by rw [Int.mul_comm b2.den b1.den]
      _ = (a2.num * a1.den) * (b1.den * b2.den) := (Int.mul_assoc ..).symm
  have hB1 : (b1.num * a1.den) * (a2.den * b2.den) = (b1.num * b2.den) * (a1.den * a2.den) := by
    calc
      (b1.num * a1.den) * (a2.den * b2.den)
          = b1.num * (a1.den * (a2.den * b2.den)) := Int.mul_assoc ..
      _ = b1.num * ((a1.den * a2.den) * b2.den) := by rw [Int.mul_assoc a1.den a2.den b2.den]
      _ = b1.num * (b2.den * (a1.den * a2.den)) := by rw [Int.mul_comm (a1.den * a2.den) b2.den]
      _ = (b1.num * b2.den) * (a1.den * a2.den) := (Int.mul_assoc ..).symm
  have hB2 : (b2.num * a2.den) * (a1.den * b1.den) = (b2.num * b1.den) * (a1.den * a2.den) := by
    calc
      (b2.num * a2.den) * (a1.den * b1.den)
          = b2.num * (a2.den * (a1.den * b1.den)) := Int.mul_assoc ..
      _ = b2.num * ((a2.den * a1.den) * b1.den) := by rw [Int.mul_assoc a2.den a1.den b1.den]
      _ = b2.num * ((a1.den * a2.den) * b1.den) := by rw [Int.mul_comm a2.den a1.den]
      _ = b2.num * (b1.den * (a1.den * a2.den)) := by rw [Int.mul_comm (a1.den * a2.den) b1.den]
      _ = (b2.num * b1.den) * (a1.den * a2.den) := (Int.mul_assoc ..).symm
  rw [hA1, hA2, hB1, hB2]
  exact Int.add_le_add h1 h2

/-- Monotonicity of division by a strictly positive rational (`a <= b -> 0 < k -> a/k <= b/k`). -/
theorem divPos_le_divPos {a b k : Q} (hab : a.le b) (hk : 0 < k.num) :
    (divPos a k hk).le (divPos b k hk) := by
  unfold le at hab ⊢
  change (a.num * k.den) * (b.den * k.num) ≤ (b.num * k.den) * (a.den * k.num)
  have hKPos : 0 ≤ k.den * k.num := Int.mul_nonneg (Int.le_of_lt k.den_pos) (Int.le_of_lt hk)
  have hStep : (a.num * b.den) * (k.den * k.num) ≤ (b.num * a.den) * (k.den * k.num) :=
    Int.mul_le_mul_of_nonneg_right hab hKPos
  have hL : (a.num * k.den) * (b.den * k.num) = (a.num * b.den) * (k.den * k.num) := by
    calc
      (a.num * k.den) * (b.den * k.num)
          = a.num * (k.den * (b.den * k.num)) := Int.mul_assoc ..
      _ = a.num * ((k.den * b.den) * k.num) := by rw [Int.mul_assoc k.den b.den k.num]
      _ = a.num * ((b.den * k.den) * k.num) := by rw [Int.mul_comm k.den b.den]
      _ = a.num * (b.den * (k.den * k.num)) := by rw [Int.mul_assoc b.den k.den k.num]
      _ = (a.num * b.den) * (k.den * k.num) := (Int.mul_assoc ..).symm
  have hR : (b.num * k.den) * (a.den * k.num) = (b.num * a.den) * (k.den * k.num) := by
    calc
      (b.num * k.den) * (a.den * k.num)
          = b.num * (k.den * (a.den * k.num)) := Int.mul_assoc ..
      _ = b.num * ((k.den * a.den) * k.num) := by rw [Int.mul_assoc k.den a.den k.num]
      _ = b.num * ((a.den * k.den) * k.num) := by rw [Int.mul_comm k.den a.den]
      _ = b.num * (a.den * (k.den * k.num)) := by rw [Int.mul_assoc a.den k.den k.num]
      _ = (b.num * a.den) * (k.den * k.num) := (Int.mul_assoc ..).symm
  rw [hL, hR]
  exact hStep

end Q

/-! ## 2. Exact Stoichiometric Constants & Mass Conversion Factors (IPCC 2006 / ISO 14064-1) -/

def kgPerTonne : Q := Q.ofInt 1000
def gPerTonne  : Q := Q.ofInt 1000000

/-- Molar mass conversion ratio C -> CO2 (`44 / 12`). -/
def stoich_CO2_per_C : Q := Q.mkPos 44 12

/-- Molar mass conversion ratio C -> CH4 (`16 / 12`). -/
def stoich_CH4_per_C : Q := Q.mkPos 16 12

/-- Molar mass conversion ratio CH4 -> CO2 in flaring/oxidation (`44 / 16`). -/
def stoich_CO2_per_CH4 : Q := Q.mkPos 44 16

/-- Molar mass conversion ratio N -> N2O (`44 / 28`). -/
def stoich_N2O_per_N : Q := Q.mkPos 44 28

def toTonnesFromKg (kg : Q) : Q := Q.divPos kg kgPerTonne (by decide)
def toTonnesFromG  (g  : Q) : Q := Q.divPos g  gPerTonne  (by decide)

/-! ## 3. IPCC AR6 WG1 Table 7.15 (100-year GWP) -/

/-- Regulated greenhouse gases under ABNT NBR ISO 14064-1:2022 & IPCC AR6 WG1. -/
inductive Iso14064Gas where
  | CO2
  | CH4_comb_bio          -- Combustion & biogenic CH4: GWP-100 = 27
  | CH4_fossil_proc_fug   -- Non-combustion fossil process/fugitive CH4: GWP-100 = 29.8
  | N2O
  -- 19 HFCs (IPCC AR6 WG1 Table 7.15)
  | HFC_23 | HFC_32 | HFC_41 | HFC_125 | HFC_134 | HFC_134a
  | HFC_143 | HFC_143a | HFC_152 | HFC_152a | HFC_161
  | HFC_227ea | HFC_236cb | HFC_236ea | HFC_236fa
  | HFC_245ca | HFC_245fa | HFC_365mfc | HFC_43_10mee
  -- 10 PFCs & fluorinated compounds (IPCC AR6 WG1 Table 7.15)
  | PFC_14 | PFC_116 | PFC_218 | PFC_318
  | PFC_3_1_10 | PFC_4_1_12 | PFC_5_1_14 | PFC_9_1_18
  | SF5CF3
  | Perfluorocyclopropane -- c-C3F6 (default GWP-100 = 9200, IPCC AR6 Table 7.15)
  -- SF6 and NF3
  | SF6
  | NF3
  deriving DecidableEq, Repr

/-- Exact IPCC AR6 WG1 100-year Global Warming Potential (GWP-100),
    with default `c-C3F6` (`Perfluorocyclopropane`) = `9200`. -/
def gwpAR6 (gwpPfc : Q := Q.ofInt 9200) : Iso14064Gas → Q
  | .CO2                   => Q.ofInt 1
  | .CH4_comb_bio          => Q.ofInt 27
  | .CH4_fossil_proc_fug   => Q.mkPos 298 10    -- 29.8
  | .N2O                   => Q.ofInt 273
  | .HFC_23                => Q.ofInt 14600
  | .HFC_32                => Q.ofInt 771
  | .HFC_41                => Q.ofInt 135
  | .HFC_125               => Q.ofInt 3740
  | .HFC_134               => Q.ofInt 1260
  | .HFC_134a              => Q.ofInt 1530
  | .HFC_143               => Q.ofInt 364
  | .HFC_143a              => Q.ofInt 5810
  | .HFC_152               => Q.mkPos 215 10    -- 21.5
  | .HFC_152a              => Q.ofInt 164
  | .HFC_161               => Q.mkPos 484 100   -- 4.84
  | .HFC_227ea             => Q.ofInt 3600
  | .HFC_236cb             => Q.ofInt 1350
  | .HFC_236ea             => Q.ofInt 1500
  | .HFC_236fa             => Q.ofInt 8690
  | .HFC_245ca             => Q.ofInt 787
  | .HFC_245fa             => Q.ofInt 962
  | .HFC_365mfc            => Q.ofInt 914
  | .HFC_43_10mee          => Q.ofInt 1600
  | .SF6                   => Q.ofInt 24300
  | .NF3                   => Q.ofInt 17400
  | .PFC_14                => Q.ofInt 7380
  | .PFC_116               => Q.ofInt 12400
  | .PFC_218               => Q.ofInt 9290
  | .PFC_318               => Q.ofInt 10200
  | .PFC_3_1_10            => Q.ofInt 10000
  | .PFC_4_1_12            => Q.ofInt 9220
  | .PFC_5_1_14            => Q.ofInt 8620
  | .PFC_9_1_18            => Q.ofInt 7480
  | .SF5CF3                => Q.ofInt 18500
  | .Perfluorocyclopropane => gwpPfc

def gwpCO2       : Q := Q.ofInt 1
def gwpCH4       : Q := Q.ofInt 27
def gwpCH4Fossil : Q := Q.mkPos 298 10
def gwpN2O       : Q := Q.ofInt 273
def gwpSF6       : Q := Q.ofInt 24300
def gwpNF3       : Q := Q.ofInt 17400

/-- **Invariant 1 (IPCC AR6 Fossil Methane Premium):**
    Non-combustion fossil CH4 (process/fugitive = 29.8) strictly exceeds combustion/biogenic CH4 (27.0). -/
theorem ar6_fossil_ch4_strictly_higher : gwpCH4.lt gwpCH4Fossil := by
  decide

/-- **Invariant 2 (Universal Strict Positivity of IPCC AR6 GWP-100):**
    For EVERY regulated gas and ANY strictly positive `c-C3F6` parameter (`gwpPfc.pos`, default `9200`),
    `gwpAR6 gwpPfc g` is strictly positive (`0 < num`). -/
theorem gwpAR6_all_pos (gwpPfc : Q) (hp : gwpPfc.pos) (g : Iso14064Gas) :
    (gwpAR6 gwpPfc g).pos := by
  cases g <;> simp only [gwpAR6]
  all_goals first | exact hp | decide

/-! ## 4. Gas Mass Vector, Additivity & Biogenic CO2 Separation (ABNT NBR ISO 14064-1:2022) -/

/-- Exact mass balance (metric tonnes) per gas with separated biogenic CO2 memo fluxes. -/
structure EmissionVector where
  co2                : Q := Q.zero
  ch4CombBio         : Q := Q.zero
  ch4FossilProcFug   : Q := Q.zero
  n2o                : Q := Q.zero
  hfcTonnes          : List (Iso14064Gas × Q) := []
  pfcTonnes          : List (Iso14064Gas × Q) := []
  sf6                : Q := Q.zero
  nf3                : Q := Q.zero
  co2BiogenicEmit    : Q := Q.zero  -- Strictly reported outside anthropogenic tCO2e total
  co2BiogenicRemoval : Q := Q.zero  -- Strictly reported outside anthropogenic tCO2e total

/-- Component-wise addition of two ISO 14064-1 emission vectors. -/
def EmissionVector.add (v1 v2 : EmissionVector) : EmissionVector :=
  { co2                := v1.co2 + v2.co2
    ch4CombBio         := v1.ch4CombBio + v2.ch4CombBio
    ch4FossilProcFug   := v1.ch4FossilProcFug + v2.ch4FossilProcFug
    n2o                := v1.n2o + v2.n2o
    hfcTonnes          := v1.hfcTonnes ++ v2.hfcTonnes
    pfcTonnes          := v1.pfcTonnes ++ v2.pfcTonnes
    sf6                := v1.sf6 + v2.sf6
    nf3                := v1.nf3 + v2.nf3
    co2BiogenicEmit    := v1.co2BiogenicEmit + v2.co2BiogenicEmit
    co2BiogenicRemoval := v1.co2BiogenicRemoval + v2.co2BiogenicRemoval }

instance : Add EmissionVector := ⟨EmissionVector.add⟩

def EmissionVector.totalCH4 (v : EmissionVector) : Q :=
  v.ch4CombBio + v.ch4FossilProcFug

def EmissionVector.hfcCO2e (gwpPfcCyc : Q) (v : EmissionVector) : Q :=
  Q.sum (v.hfcTonnes.map (fun (g, t) => t * gwpAR6 gwpPfcCyc g))

def EmissionVector.pfcCO2e (gwpPfcCyc : Q) (v : EmissionVector) : Q :=
  Q.sum (v.pfcTonnes.map (fun (g, t) => t * gwpAR6 gwpPfcCyc g))

/-- Anthropogenic ISO 14064-1 total in tCO2e (excluding biogenic CO2 memo entries). -/
def EmissionVector.totalCO2e (gwpPfcCyc : Q := Q.ofInt 9200) (v : EmissionVector) : Q :=
  v.co2 * gwpCO2
  + v.ch4CombBio * gwpCH4
  + v.ch4FossilProcFug * gwpCH4Fossil
  + v.n2o * gwpN2O
  + v.hfcCO2e gwpPfcCyc
  + v.pfcCO2e gwpPfcCyc
  + v.sf6 * gwpSF6
  + v.nf3 * gwpNF3

/-- Alias for ISO 14064-1 anthropogenic tCO2e total. -/
def iso14064Co2e (v : EmissionVector) (gwpPfcCyc : Q := Q.ofInt 9200) : Q :=
  v.totalCO2e gwpPfcCyc

/-- **Invariant 3 (ISO 14064-1 Biogenic CO2 Isolation):**
    Modifying biogenic CO2 emissions or removals never alters anthropogenic tCO2e totals. -/
theorem biogenic_does_not_affect_iso14064_co2e
    (gwpPfcCyc : Q) (v : EmissionVector) (bEmit bRem : Q) :
    ({ v with co2BiogenicEmit := bEmit, co2BiogenicRemoval := bRem }).totalCO2e gwpPfcCyc
      = v.totalCO2e gwpPfcCyc := rfl

/-- **Invariant 4 (Exact Additivity of `EmissionVector.add` under `iso14064Co2e`):**
    Consolidating two facility/source emission vectors preserves exact anthropogenic tCO2e:
    `iso14064Co2e (v1 + v2) ≈ iso14064Co2e v1 + iso14064Co2e v2`. -/
theorem emissionVector_add_iso14064Co2e_additive
    (gwpPfcCyc : Q) (v1 v2 : EmissionVector) :
    iso14064Co2e (v1 + v2) gwpPfcCyc ≈
      iso14064Co2e v1 gwpPfcCyc + iso14064Co2e v2 gwpPfcCyc := by
  unfold iso14064Co2e EmissionVector.totalCO2e EmissionVector.hfcCO2e EmissionVector.pfcCO2e
  change (v1.co2 + v2.co2) * gwpCO2
    + (v1.ch4CombBio + v2.ch4CombBio) * gwpCH4
    + (v1.ch4FossilProcFug + v2.ch4FossilProcFug) * gwpCH4Fossil
    + (v1.n2o + v2.n2o) * gwpN2O
    + Q.sum ((v1.hfcTonnes ++ v2.hfcTonnes).map (fun (g, t) => t * gwpAR6 gwpPfcCyc g))
    + Q.sum ((v1.pfcTonnes ++ v2.pfcTonnes).map (fun (g, t) => t * gwpAR6 gwpPfcCyc g))
    + (v1.sf6 + v2.sf6) * gwpSF6
    + (v1.nf3 + v2.nf3) * gwpNF3 ≈ _
  have h1 : (v1.co2 + v2.co2) * gwpCO2 ≈ v1.co2 * gwpCO2 + v2.co2 * gwpCO2 :=
    Q.add_mul_eqv v1.co2 v2.co2 gwpCO2
  have h2 : (v1.ch4CombBio + v2.ch4CombBio) * gwpCH4 ≈ v1.ch4CombBio * gwpCH4 + v2.ch4CombBio * gwpCH4 :=
    Q.add_mul_eqv v1.ch4CombBio v2.ch4CombBio gwpCH4
  have h3 : (v1.ch4FossilProcFug + v2.ch4FossilProcFug) * gwpCH4Fossil ≈
      v1.ch4FossilProcFug * gwpCH4Fossil + v2.ch4FossilProcFug * gwpCH4Fossil :=
    Q.add_mul_eqv v1.ch4FossilProcFug v2.ch4FossilProcFug gwpCH4Fossil
  have h4 : (v1.n2o + v2.n2o) * gwpN2O ≈ v1.n2o * gwpN2O + v2.n2o * gwpN2O :=
    Q.add_mul_eqv v1.n2o v2.n2o gwpN2O
  have h5 :
      Q.sum ((v1.hfcTonnes ++ v2.hfcTonnes).map (fun (g, t) => t * gwpAR6 gwpPfcCyc g)) ≈
        Q.sum (v1.hfcTonnes.map (fun (g, t) => t * gwpAR6 gwpPfcCyc g)) +
        Q.sum (v2.hfcTonnes.map (fun (g, t) => t * gwpAR6 gwpPfcCyc g)) := by
    rw [List.map_append]
    exact Q.sum_append_eqv _ _
  have h6 :
      Q.sum ((v1.pfcTonnes ++ v2.pfcTonnes).map (fun (g, t) => t * gwpAR6 gwpPfcCyc g)) ≈
        Q.sum (v1.pfcTonnes.map (fun (g, t) => t * gwpAR6 gwpPfcCyc g)) +
        Q.sum (v2.pfcTonnes.map (fun (g, t) => t * gwpAR6 gwpPfcCyc g)) := by
    rw [List.map_append]
    exact Q.sum_append_eqv _ _
  have h7 : (v1.sf6 + v2.sf6) * gwpSF6 ≈ v1.sf6 * gwpSF6 + v2.sf6 * gwpSF6 :=
    Q.add_mul_eqv v1.sf6 v2.sf6 gwpSF6
  have h8 : (v1.nf3 + v2.nf3) * gwpNF3 ≈ v1.nf3 * gwpNF3 + v2.nf3 * gwpNF3 :=
    Q.add_mul_eqv v1.nf3 v2.nf3 gwpNF3
  have s2 := Q.eqv_trans (Q.add_eqv_add h1 h2) (Q.add_interchange_eqv ..)
  have s3 := Q.eqv_trans (Q.add_eqv_add s2 h3) (Q.add_interchange_eqv ..)
  have s4 := Q.eqv_trans (Q.add_eqv_add s3 h4) (Q.add_interchange_eqv ..)
  have s5 := Q.eqv_trans (Q.add_eqv_add s4 h5) (Q.add_interchange_eqv ..)
  have s6 := Q.eqv_trans (Q.add_eqv_add s5 h6) (Q.add_interchange_eqv ..)
  have s7 := Q.eqv_trans (Q.add_eqv_add s6 h7) (Q.add_interchange_eqv ..)
  exact Q.eqv_trans (Q.add_eqv_add s7 h8) (Q.add_interchange_eqv ..)

/-! ## 5. Category 1 / Scope 1 -- Direct Combustion & Brazilian Mandatory Blends (EPE BEN / ANP) -/

inductive CommercialFuelClass where
  | commercialGasoline -- Commercial Gasoline C (fossil Gasoline A + anhydrous ethanol blend E27/E30/E32)
  | commercialDiesel   -- Commercial Diesel (fossil mineral diesel + biodiesel blend B14/B15)
  | pureFossil         -- 100% fossil fuel (natural gas, LPG, pure mineral diesel)
  | pureBiomass        -- 100% biogenic fuel (hydrated ethanol, wood pellets, biogas)
  deriving DecidableEq, Repr

structure StationaryFuelInput where
  fuelClass     : CommercialFuelClass
  quantity      : Q
  percEthanol   : Q
  percBiodiesel : Q
  efFossilCO2   : Q
  efFossilCH4   : Q
  efFossilN2O   : Q
  efBioCO2      : Q
  efBioCH4      : Q
  efBioN2O      : Q

def stationaryFossilQty (inp : StationaryFuelInput) : Q :=
  match inp.fuelClass with
  | .commercialGasoline => inp.quantity * (Q.one - inp.percEthanol)
  | .commercialDiesel   => inp.quantity * (Q.one - inp.percBiodiesel)
  | .pureFossil         => inp.quantity
  | .pureBiomass        => Q.zero

def stationaryBioQty (inp : StationaryFuelInput) : Q :=
  match inp.fuelClass with
  | .commercialGasoline => inp.quantity * inp.percEthanol
  | .commercialDiesel   => inp.quantity * inp.percBiodiesel
  | .pureFossil         => Q.zero
  | .pureBiomass        => inp.quantity

/-- Line-by-line ISO 14064-1 Category 1 stationary combustion calculation. -/
def calcStationary (inp : StationaryFuelInput) : EmissionVector :=
  let qF := stationaryFossilQty inp
  let qB := stationaryBioQty inp
  let co2F := toTonnesFromKg (qF * inp.efFossilCO2)
  let ch4F := toTonnesFromKg (qF * inp.efFossilCH4)
  let n2oF := toTonnesFromKg (qF * inp.efFossilN2O)
  let co2B := toTonnesFromKg (qB * inp.efBioCO2)
  let ch4B := toTonnesFromKg (qB * inp.efBioCH4)
  let n2oB := toTonnesFromKg (qB * inp.efBioN2O)
  { co2             := co2F
    ch4CombBio      := ch4F + ch4B
    n2o             := n2oF + n2oB
    co2BiogenicEmit := co2B }

/-- **Invariant 5 (Exact Brazilian Blend Mass/Volume Conservation):**
    For ANP commercial Gasoline C (E27/E30/E32) and Diesel (B14/B15), `Q_fossil + Q_bio ≈ Q_total`. -/
theorem stationary_blend_conservation (inp : StationaryFuelInput)
    (h : inp.fuelClass = .commercialGasoline ∨ inp.fuelClass = .commercialDiesel) :
    stationaryFossilQty inp + stationaryBioQty inp ≈ inp.quantity := by
  cases h with
  | inl hg =>
      simp [stationaryFossilQty, stationaryBioQty, hg]
      exact Q.partition_conserves inp.quantity inp.percEthanol
  | inr hd =>
      simp [stationaryFossilQty, stationaryBioQty, hd]
      exact Q.partition_conserves inp.quantity inp.percBiodiesel

/-- **Invariant 6 (Biogenic CO2 Emission Factor Isolation):**
    Changing the biogenic CO2 factor never changes Scope 1 anthropogenic tCO2e. -/
theorem stationary_bio_co2_ef_invariant (inp : StationaryFuelInput) (gwpPfcCyc efNew : Q) :
    (calcStationary { inp with efBioCO2 := efNew }).totalCO2e gwpPfcCyc =
    (calcStationary inp).totalCO2e gwpPfcCyc := rfl

/-- **Invariant 7 (Stationary Combustion Non-Negativity under Valid Blend `0 <= perc <= 1`):**
    Under valid blend fractions and non-negative fuel quantity and emission factors,
    both fossil CO2 mass and anthropogenic tCO2e are guaranteed non-negative. -/
theorem calcStationary_nonneg
    (inp : StationaryFuelInput)
    (gwpPfcCyc : Q)
    (hQty : inp.quantity.nonneg)
    (hEth : inp.percEthanol.nonneg ∧ inp.percEthanol.le Q.one)
    (hBio : inp.percBiodiesel.nonneg ∧ inp.percBiodiesel.le Q.one)
    (hEfFCO2 : inp.efFossilCO2.nonneg)
    (hEfFCH4 : inp.efFossilCH4.nonneg)
    (hEfFN2O : inp.efFossilN2O.nonneg)
    (hEfBCH4 : inp.efBioCH4.nonneg)
    (hEfBN2O : inp.efBioN2O.nonneg) :
    (calcStationary inp).co2.nonneg ∧
      ((calcStationary inp).totalCO2e gwpPfcCyc).nonneg := by
  have hQF : (stationaryFossilQty inp).nonneg := by
    cases hCls : inp.fuelClass <;> simp [stationaryFossilQty, hCls]
    · exact Q.mul_nonneg hQty (Q.one_sub_nonneg hEth.2)
    · exact Q.mul_nonneg hQty (Q.one_sub_nonneg hBio.2)
    · exact hQty
    · exact Int.le_refl 0
  have hQB : (stationaryBioQty inp).nonneg := by
    cases hCls : inp.fuelClass <;> simp [stationaryBioQty, hCls]
    · exact Q.mul_nonneg hQty hEth.1
    · exact Q.mul_nonneg hQty hBio.1
    · exact Int.le_refl 0
    · exact hQty
  have hCo2F : (toTonnesFromKg (stationaryFossilQty inp * inp.efFossilCO2)).nonneg :=
    Q.divPos_nonneg (Q.mul_nonneg hQF hEfFCO2) (by decide)
  have hCh4F : (toTonnesFromKg (stationaryFossilQty inp * inp.efFossilCH4)).nonneg :=
    Q.divPos_nonneg (Q.mul_nonneg hQF hEfFCH4) (by decide)
  have hN2oF : (toTonnesFromKg (stationaryFossilQty inp * inp.efFossilN2O)).nonneg :=
    Q.divPos_nonneg (Q.mul_nonneg hQF hEfFN2O) (by decide)
  have hCh4B : (toTonnesFromKg (stationaryBioQty inp * inp.efBioCH4)).nonneg :=
    Q.divPos_nonneg (Q.mul_nonneg hQB hEfBCH4) (by decide)
  have hN2oB : (toTonnesFromKg (stationaryBioQty inp * inp.efBioN2O)).nonneg :=
    Q.divPos_nonneg (Q.mul_nonneg hQB hEfBN2O) (by decide)
  refine ⟨hCo2F, ?_⟩
  unfold calcStationary EmissionVector.totalCO2e EmissionVector.hfcCO2e EmissionVector.pfcCO2e
  dsimp only
  simp only [List.map_nil, Q.sum]
  have hZero : Q.zero.nonneg := Int.le_refl 0
  have hGCo2 : gwpCO2.nonneg := by decide
  have hGCh4 : gwpCH4.nonneg := by decide
  have hGCh4F : gwpCH4Fossil.nonneg := by decide
  have hGN2o : gwpN2O.nonneg := by decide
  have hGSf6 : gwpSF6.nonneg := by decide
  have hGNf3 : gwpNF3.nonneg := by decide
  apply Q.add_nonneg
  · apply Q.add_nonneg
    · apply Q.add_nonneg
      · apply Q.add_nonneg
        · apply Q.add_nonneg
          · apply Q.add_nonneg
            · apply Q.add_nonneg
              · exact Q.mul_nonneg hCo2F hGCo2
              · exact Q.mul_nonneg (Q.add_nonneg hCh4F hCh4B) hGCh4
            · exact Q.mul_nonneg hZero hGCh4F
          · exact Q.mul_nonneg (Q.add_nonneg hN2oF hN2oB) hGN2o
        · exact hZero
      · exact hZero
    · exact Q.mul_nonneg hZero hGSf6
  · exact Q.mul_nonneg hZero hGNf3

/-- **Invariant 8 (Stationary Combustion Monotonicity in Fuel Quantity):**
    Under valid blend fractions `0 <= perc <= 1` and non-negative emission factors,
    burning more fuel (`q1 <= q2`) never reduces fossil CO2 or anthropogenic tCO2e. -/
theorem calcStationary_monotone_in_quantity
    (inp : StationaryFuelInput)
    (q1 q2 gwpPfcCyc : Q)
    (hQ : q1.le q2)
    (hEth : inp.percEthanol.nonneg ∧ inp.percEthanol.le Q.one)
    (hBio : inp.percBiodiesel.nonneg ∧ inp.percBiodiesel.le Q.one)
    (hEfFCO2 : inp.efFossilCO2.nonneg)
    (hEfFCH4 : inp.efFossilCH4.nonneg)
    (hEfFN2O : inp.efFossilN2O.nonneg)
    (hEfBCH4 : inp.efBioCH4.nonneg)
    (hEfBN2O : inp.efBioN2O.nonneg) :
    (calcStationary { inp with quantity := q1 }).co2.le
      (calcStationary { inp with quantity := q2 }).co2 ∧
    ((calcStationary { inp with quantity := q1 }).totalCO2e gwpPfcCyc).le
      ((calcStationary { inp with quantity := q2 }).totalCO2e gwpPfcCyc) := by
  have hQF : (stationaryFossilQty { inp with quantity := q1 }).le
      (stationaryFossilQty { inp with quantity := q2 }) := by
    cases inp.fuelClass <;> simp [stationaryFossilQty]
    · exact Q.mul_le_mul_of_nonneg_right hQ (Q.one_sub_nonneg hEth.2)
    · exact Q.mul_le_mul_of_nonneg_right hQ (Q.one_sub_nonneg hBio.2)
    · exact hQ
    · exact Q.le_refl Q.zero
  have hQB : (stationaryBioQty { inp with quantity := q1 }).le
      (stationaryBioQty { inp with quantity := q2 }) := by
    cases inp.fuelClass <;> simp [stationaryBioQty]
    · exact Q.mul_le_mul_of_nonneg_right hQ hEth.1
    · exact Q.mul_le_mul_of_nonneg_right hQ hBio.1
    · exact Q.le_refl Q.zero
    · exact hQ
  have hCo2F :
      (toTonnesFromKg (stationaryFossilQty { inp with quantity := q1 } * inp.efFossilCO2)).le
      (toTonnesFromKg (stationaryFossilQty { inp with quantity := q2 } * inp.efFossilCO2)) :=
    Q.divPos_le_divPos (Q.mul_le_mul_of_nonneg_right hQF hEfFCO2) (by decide)
  have hCh4F :
      (toTonnesFromKg (stationaryFossilQty { inp with quantity := q1 } * inp.efFossilCH4)).le
      (toTonnesFromKg (stationaryFossilQty { inp with quantity := q2 } * inp.efFossilCH4)) :=
    Q.divPos_le_divPos (Q.mul_le_mul_of_nonneg_right hQF hEfFCH4) (by decide)
  have hN2oF :
      (toTonnesFromKg (stationaryFossilQty { inp with quantity := q1 } * inp.efFossilN2O)).le
      (toTonnesFromKg (stationaryFossilQty { inp with quantity := q2 } * inp.efFossilN2O)) :=
    Q.divPos_le_divPos (Q.mul_le_mul_of_nonneg_right hQF hEfFN2O) (by decide)
  have hCh4B :
      (toTonnesFromKg (stationaryBioQty { inp with quantity := q1 } * inp.efBioCH4)).le
      (toTonnesFromKg (stationaryBioQty { inp with quantity := q2 } * inp.efBioCH4)) :=
    Q.divPos_le_divPos (Q.mul_le_mul_of_nonneg_right hQB hEfBCH4) (by decide)
  have hN2oB :
      (toTonnesFromKg (stationaryBioQty { inp with quantity := q1 } * inp.efBioN2O)).le
      (toTonnesFromKg (stationaryBioQty { inp with quantity := q2 } * inp.efBioN2O)) :=
    Q.divPos_le_divPos (Q.mul_le_mul_of_nonneg_right hQB hEfBN2O) (by decide)
  refine ⟨hCo2F, ?_⟩
  unfold calcStationary EmissionVector.totalCO2e EmissionVector.hfcCO2e EmissionVector.pfcCO2e
  dsimp only
  simp only [List.map_nil, Q.sum]
  have hGCo2 : gwpCO2.nonneg := by decide
  have hGCh4 : gwpCH4.nonneg := by decide
  have hGN2o : gwpN2O.nonneg := by decide
  apply Q.add_le_add
  · apply Q.add_le_add
    · apply Q.add_le_add
      · apply Q.add_le_add
        · apply Q.add_le_add
          · apply Q.add_le_add
            · apply Q.add_le_add
              · exact Q.mul_le_mul_of_nonneg_right hCo2F hGCo2
              · exact Q.mul_le_mul_of_nonneg_right (Q.add_le_add hCh4F hCh4B) hGCh4
            · exact Q.le_refl _
          · exact Q.mul_le_mul_of_nonneg_right (Q.add_le_add hN2oF hN2oB) hGN2o
        · exact Q.le_refl _
      · exact Q.le_refl _
    · exact Q.le_refl _
  · exact Q.le_refl _

/-! ### 5.2 Mobile Combustion Monthly Blend Split (ANP E30/E32 & B15) -/

structure MonthlyFuelEntry where
  qty          : Q
  bioBlendFrac : Q

def mobileFossilQty (e : MonthlyFuelEntry) : Q :=
  e.qty * (Q.one - e.bioBlendFrac)

def mobileBioQty (e : MonthlyFuelEntry) : Q :=
  e.qty * e.bioBlendFrac

/-- **Invariant 9 (Monthly Mobile Blend Conservation):**
    Every monthly fuel entry partitions into fossil and biogenic shares with zero volume drift. -/
theorem mobile_monthly_blend_conservation (e : MonthlyFuelEntry) :
    mobileFossilQty e + mobileBioQty e ≈ e.qty :=
  Q.partition_conserves e.qty e.bioBlendFrac

/-! ## 6. Category 2 / Scope 2 -- Imported Electricity Dual Reporting (MCTI SIRENE SIN) -/

inductive Scope2ReportingBasis where
  | locationBased  -- Regional grid average (e.g., MCTI SIRENE SIN Brazil)
  | marketBased    -- Contractual purchase choice (PPA / I-REC / residual mix)
  deriving DecidableEq, Repr

/-- Typed inventory ledger line separating Scope 1, Scope 2 location/market, Scope 3, and biogenic CO2 memo. -/
inductive InventoryLedgerLine where
  | scope1 (tCo2e : Q)
  | scope2Location (tCo2e : Q)
  | scope2Market (tCo2e : Q)
  | scope3 (tCo2e : Q)
  | biogenicCo2Memo (tCo2 : Q)

/-- Exact line contribution under a declared Scope 2 reporting basis (never sums both Scope 2 methods or biogenic CO2). -/
def ledgerLineContribution (basis : Scope2ReportingBasis) (line : InventoryLedgerLine) : Q :=
  match line with
  | .scope1 x         => x
  | .scope2Location x => match basis with | .locationBased => x | .marketBased => Q.zero
  | .scope2Market x   => match basis with | .locationBased => Q.zero | .marketBased => x
  | .scope3 x         => x
  | .biogenicCo2Memo _ => Q.zero

/-- Recursive exact sum of consolidated anthropogenic emissions across an arbitrary finite ledger. -/
def consolidateLedger (basis : Scope2ReportingBasis) : List InventoryLedgerLine -> Q
  | []      => Q.zero
  | l :: ls => ledgerLineContribution basis l + consolidateLedger basis ls

/-- Recursive exact sum of biogenic CO2 memo lines (strictly separated from anthropogenic total). -/
def sumBiogenicLedger : List InventoryLedgerLine -> Q
  | []      => Q.zero
  | .biogenicCo2Memo b :: ls => b + sumBiogenicLedger ls
  | _ :: ls => sumBiogenicLedger ls

/-- Helper: ledger consolidation is additive over arbitrary list concatenation (`xs ++ ys`). -/
theorem consolidateLedger_append
    (basis : Scope2ReportingBasis) (xs ys : List InventoryLedgerLine) :
    consolidateLedger basis (xs ++ ys) ≈
      consolidateLedger basis xs + consolidateLedger basis ys := by
  induction xs with
  | nil =>
    simp only [List.nil_append, consolidateLedger]
    exact Q.eqv_symm (Q.zero_add_eqv (consolidateLedger basis ys))
  | cons l ls ih =>
    simp only [List.cons_append, consolidateLedger]
    have hStep :
        ledgerLineContribution basis l + consolidateLedger basis (ls ++ ys) ≈
          ledgerLineContribution basis l + (consolidateLedger basis ls + consolidateLedger basis ys) :=
      Q.add_eqv_add (Q.eqv_refl _) ih
    exact Q.eqv_trans hStep (Q.eqv_symm (Q.add_assoc_eqv _ _ _))

/-- **Invariant 10 (Zero Scope 2 Dual-Reporting Double-Counting over Arbitrary Ledgers):**
    Inserting ANY market-based Scope 2 record anywhere in an inventory ledger leaves the
    location-based consolidated total rationally unchanged, and inserting ANY location-based
    Scope 2 record leaves the market-based consolidated total rationally unchanged. -/
theorem scope2_dual_reporting_no_double_count
    (prefixLines suffixLines : List InventoryLedgerLine) (altMarket altLocation : Q) :
    consolidateLedger .locationBased (prefixLines ++ [.scope2Market altMarket] ++ suffixLines) ≈
      consolidateLedger .locationBased (prefixLines ++ suffixLines) ∧
    consolidateLedger .marketBased (prefixLines ++ [.scope2Location altLocation] ++ suffixLines) ≈
      consolidateLedger .marketBased (prefixLines ++ suffixLines) := by
  constructor
  · have h1 := consolidateLedger_append .locationBased prefixLines (.scope2Market altMarket :: suffixLines)
    have h2 :
        consolidateLedger .locationBased (.scope2Market altMarket :: suffixLines) ≈
          consolidateLedger .locationBased suffixLines := by
      simp only [consolidateLedger, ledgerLineContribution]
      exact Q.zero_add_eqv _
    have h3 := Q.add_eqv_add (Q.eqv_refl (consolidateLedger .locationBased prefixLines)) h2
    have h4 := Q.eqv_symm (consolidateLedger_append .locationBased prefixLines suffixLines)
    simpa [List.append_assoc] using Q.eqv_trans (Q.eqv_trans h1 h3) h4
  · have h1 := consolidateLedger_append .marketBased prefixLines (.scope2Location altLocation :: suffixLines)
    have h2 :
        consolidateLedger .marketBased (.scope2Location altLocation :: suffixLines) ≈
          consolidateLedger .marketBased suffixLines := by
      simp only [consolidateLedger, ledgerLineContribution]
      exact Q.zero_add_eqv _
    have h3 := Q.add_eqv_add (Q.eqv_refl (consolidateLedger .marketBased prefixLines)) h2
    have h4 := Q.eqv_symm (consolidateLedger_append .marketBased prefixLines suffixLines)
    simpa [List.append_assoc] using Q.eqv_trans (Q.eqv_trans h1 h3) h4

/-- **Invariant 11 (Grand Total Biogenic Isolation over Arbitrary Ledgers):**
    Inserting ANY biogenic CO2 memo record anywhere in an inventory ledger never contaminates
    consolidated ISO 14064-1 anthropogenic tCO2e under either Scope 2 basis. -/
theorem consolidated_total_biogenic_invariant
    (basis : Scope2ReportingBasis)
    (prefixLines suffixLines : List InventoryLedgerLine)
    (altBio : Q) :
    consolidateLedger basis (prefixLines ++ [.biogenicCo2Memo altBio] ++ suffixLines) ≈
      consolidateLedger basis (prefixLines ++ suffixLines) := by
  have h1 := consolidateLedger_append basis prefixLines (.biogenicCo2Memo altBio :: suffixLines)
  have h2 :
      consolidateLedger basis (.biogenicCo2Memo altBio :: suffixLines) ≈
        consolidateLedger basis suffixLines := by
    simp only [consolidateLedger, ledgerLineContribution]
    exact Q.zero_add_eqv _
  have h3 := Q.add_eqv_add (Q.eqv_refl (consolidateLedger basis prefixLines)) h2
  have h4 := Q.eqv_symm (consolidateLedger_append basis prefixLines suffixLines)
  simpa [List.append_assoc] using Q.eqv_trans (Q.eqv_trans h1 h3) h4

/-- **Invariant 12 (Exact Diesel B15 2026 Witness):**
    1,000 L commercial Diesel B15 (15% biodiesel) splits into exact 850 L fossil + 150 L biogenic. -/
theorem diesel_b15_1000L_exact_split :
    let e : MonthlyFuelEntry := { qty := Q.ofInt 1000, bioBlendFrac := Q.mkPos 15 100 }
    mobileFossilQty e ≈ Q.ofInt 850 ∧ mobileBioQty e ≈ Q.ofInt 150 := by
  exact ⟨by decide, by decide⟩

end EcbytsZero.ISO14064_1_AR6
