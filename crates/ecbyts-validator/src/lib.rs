// AGPL-3.0-only — Hardened pure-std wasm32-compatible validator crate for Ecbyts Zero (AT-176).
// Zero unsafe code, zero unwrap()/expect() in library logic, zero external dependencies.

#![forbid(unsafe_code)]

use std::collections::{BTreeMap, BTreeSet};

pub const DEFAULT_SDF_MAX_STEPS: usize = 256;
pub const DEFAULT_FUSED_PERMUTATIONS: usize = 128;
pub const DEFAULT_FUSED_SEED: u32 = 0xEC87_2026;

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum ValidatorError {
    NegativeMass,
    NegativeCapacity,
    NegativeVolume,
    VolumeExceedsCapacity,
    ArithmeticOverflow,
    NonFiniteCoordinate { index: usize },
    InvalidSdfObstacle { id: String },
    InvalidSdfTraceParams,
    EmptyWitnessDataset,
    DimensionMismatch { expected: usize, actual: usize },
    InvalidLogSumExpTemp,
    NoValidBandwidths,
    InvalidProphetConfig,
    InvalidProphetTask,
    EmptyOrJaggedLossMatrix,
    NonFiniteLossEntry { row: usize, col: usize },
    InvalidIterationCount,
}

// ---------------------------------------------------------------------------
// 1. VERID Dry-Run Protocol (Exact i128 Femtogram Solute Mass Conservation)
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct VeridDryRunInput {
    pub src_volume_units: i128,
    pub src_capacity_units: i128,
    pub src_solute_mass_fg: i128,
    pub dst_volume_units: i128,
    pub dst_capacity_units: i128,
    pub dst_solute_mass_fg: i128,
    pub requested_transfer_volume_units: i128,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct VeridDryRunResult {
    pub src_volume_after_units: i128,
    pub dst_volume_after_units: i128,
    pub actual_transfer_volume_units: i128,
    pub src_solute_mass_after_fg: i128,
    pub dst_solute_mass_after_fg: i128,
    pub transferred_solute_mass_fg: i128,
    pub rounding_remainder_fg: i128,
}

fn gcd_u128(mut a: u128, mut b: u128) -> u128 {
    while b != 0 {
        let r = a % b;
        a = b;
        b = r;
    }
    if a == 0 {
        1
    } else {
        a
    }
}

pub fn verid_dry_run_protocol(input: &VeridDryRunInput) -> Result<VeridDryRunResult, ValidatorError> {
    if input.src_capacity_units < 0 || input.dst_capacity_units < 0 {
        return Err(ValidatorError::NegativeCapacity);
    }
    if input.src_volume_units < 0
        || input.dst_volume_units < 0
        || input.requested_transfer_volume_units < 0
    {
        return Err(ValidatorError::NegativeVolume);
    }
    if input.src_solute_mass_fg < 0 || input.dst_solute_mass_fg < 0 {
        return Err(ValidatorError::NegativeMass);
    }
    if input.src_volume_units > input.src_capacity_units
        || input.dst_volume_units > input.dst_capacity_units
    {
        return Err(ValidatorError::VolumeExceedsCapacity);
    }

    let _total_vol_before = input
        .src_volume_units
        .checked_add(input.dst_volume_units)
        .ok_or(ValidatorError::ArithmeticOverflow)?;
    let _total_mass_before = input
        .src_solute_mass_fg
        .checked_add(input.dst_solute_mass_fg)
        .ok_or(ValidatorError::ArithmeticOverflow)?;

    let dst_headroom = input.dst_capacity_units - input.dst_volume_units;
    let actual_transfer = input
        .requested_transfer_volume_units
        .min(input.src_volume_units)
        .min(dst_headroom);

    let (transferred_mass_fg, rounding_remainder_fg) =
        if actual_transfer == 0 || input.src_volume_units == 0 || input.src_solute_mass_fg == 0 {
            (0_i128, 0_i128)
        } else if actual_transfer == input.src_volume_units {
            (input.src_solute_mass_fg, 0_i128)
        } else {
            let xfer_u = actual_transfer as u128;
            let vol_u = input.src_volume_units as u128;
            let mass_u = input.src_solute_mass_fg as u128;
            let g = gcd_u128(xfer_u, vol_u);
            let red_xfer = xfer_u / g;
            let red_vol = vol_u / g;
            let prod = mass_u
                .checked_mul(red_xfer)
                .ok_or(ValidatorError::ArithmeticOverflow)?;
            let quot = prod / red_vol;
            let rem_reduced = prod % red_vol;
            let rem_full = rem_reduced
                .checked_mul(g)
                .ok_or(ValidatorError::ArithmeticOverflow)?;
            let q_i128 = i128::try_from(quot).map_err(|_| ValidatorError::ArithmeticOverflow)?;
            let r_i128 = i128::try_from(rem_full).map_err(|_| ValidatorError::ArithmeticOverflow)?;
            (q_i128, r_i128)
        };

    let src_volume_after_units = input.src_volume_units - actual_transfer;
    let dst_volume_after_units = input
        .dst_volume_units
        .checked_add(actual_transfer)
        .ok_or(ValidatorError::ArithmeticOverflow)?;
    let src_solute_mass_after_fg = input.src_solute_mass_fg - transferred_mass_fg;
    let dst_solute_mass_after_fg = input
        .dst_solute_mass_fg
        .checked_add(transferred_mass_fg)
        .ok_or(ValidatorError::ArithmeticOverflow)?;

    Ok(VeridDryRunResult {
        src_volume_after_units,
        dst_volume_after_units,
        actual_transfer_volume_units: actual_transfer,
        src_solute_mass_after_fg,
        dst_solute_mass_after_fg,
        transferred_solute_mass_fg: transferred_mass_fg,
        rounding_remainder_fg,
    })
}

// ---------------------------------------------------------------------------
// 2. Boundary Witness Compression (Zero Panic, Conservative Duplicate Rule)
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Point3D {
    pub x: f64,
    pub y: f64,
    pub z: f64,
}

impl Point3D {
    pub fn is_finite(&self) -> bool {
        self.x.is_finite() && self.y.is_finite() && self.z.is_finite()
    }

    fn canonical_bits(&self) -> (u64, u64, u64) {
        let nx = if self.x == 0.0 { 0.0_f64 } else { self.x };
        let ny = if self.y == 0.0 { 0.0_f64 } else { self.y };
        let nz = if self.z == 0.0 { 0.0_f64 } else { self.z };
        (nx.to_bits(), ny.to_bits(), nz.to_bits())
    }

    fn dist_sq(&self, other: &Self) -> f64 {
        let dx = self.x - other.x;
        let dy = self.y - other.y;
        let dz = self.z - other.z;
        dx * dx + dy * dy + dz * dz
    }
}

#[derive(Debug, Clone, PartialEq)]
pub struct LabeledSpatialWitness {
    pub point: Point3D,
    pub exceeded: bool,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct CompressedWitnessResult {
    pub witness_indices: Vec<usize>,
    pub effective_labels: Vec<bool>,
    pub unique_site_count: usize,
    pub duplicate_conflicts_resolved: usize,
    pub iterations_used: usize,
    pub max_iterations: usize,
}

#[derive(Clone)]
struct UniqueSite {
    point: Point3D,
    effective_label: bool,
    rep_index: usize,
}

fn classify_by_witness_sites(
    query: &Point3D,
    sites_by_rep: &BTreeMap<usize, UniqueSite>,
    active_reps: &[usize],
) -> bool {
    let mut best_dist_sq = f64::INFINITY;
    let mut best_label = false;
    let mut best_rep = usize::MAX;

    for &rep in active_reps {
        if let Some(site) = sites_by_rep.get(&rep) {
            let d_sq = query.dist_sq(&site.point);
            if d_sq < best_dist_sq - 1e-18 {
                best_dist_sq = d_sq;
                best_label = site.effective_label;
                best_rep = rep;
            } else if (d_sq - best_dist_sq).abs() <= 1e-18 {
                if site.effective_label != best_label {
                    if site.effective_label {
                        best_label = true;
                        best_rep = rep;
                    }
                } else if rep < best_rep {
                    best_rep = rep;
                }
            }
        }
    }
    best_label
}

pub fn compress_boundary_witnesses(
    points: &[LabeledSpatialWitness],
) -> Result<CompressedWitnessResult, ValidatorError> {
    let n = points.len();
    if n == 0 {
        return Ok(CompressedWitnessResult {
            witness_indices: Vec::new(),
            effective_labels: Vec::new(),
            unique_site_count: 0,
            duplicate_conflicts_resolved: 0,
            iterations_used: 0,
            max_iterations: 0,
        });
    }

    // 1. Validate every point upfront before unanimous shortcut
    for (idx, item) in points.iter().enumerate() {
        if !item.point.is_finite() {
            return Err(ValidatorError::NonFiniteCoordinate { index: idx });
        }
    }

    struct SiteBucket {
        point: Point3D,
        has_true: bool,
        has_false: bool,
        first_true_idx: usize,
        first_false_idx: usize,
        members: Vec<usize>,
    }

    let mut ordered_keys: Vec<(u64, u64, u64)> = Vec::new();
    let mut buckets: BTreeMap<(u64, u64, u64), SiteBucket> = BTreeMap::new();

    for (idx, item) in points.iter().enumerate() {
        let key = item.point.canonical_bits();
        if let Some(b) = buckets.get_mut(&key) {
            b.members.push(idx);
            if item.exceeded {
                if !b.has_true {
                    b.first_true_idx = idx;
                }
                b.has_true = true;
            } else {
                if !b.has_false {
                    b.first_false_idx = idx;
                }
                b.has_false = true;
            }
        } else {
            ordered_keys.push(key);
            buckets.insert(
                key,
                SiteBucket {
                    point: Point3D {
                        x: if item.point.x == 0.0 { 0.0 } else { item.point.x },
                        y: if item.point.y == 0.0 { 0.0 } else { item.point.y },
                        z: if item.point.z == 0.0 { 0.0 } else { item.point.z },
                    },
                    has_true: item.exceeded,
                    has_false: !item.exceeded,
                    first_true_idx: if item.exceeded { idx } else { usize::MAX },
                    first_false_idx: if !item.exceeded { idx } else { usize::MAX },
                    members: vec![idx],
                },
            );
        }
    }

    let mut effective_labels = vec![false; n];
    let mut unique_sites: Vec<UniqueSite> = Vec::with_capacity(ordered_keys.len());
    let mut sites_by_rep: BTreeMap<usize, UniqueSite> = BTreeMap::new();
    let mut duplicate_conflicts_resolved = 0_usize;

    for key in &ordered_keys {
        if let Some(b) = buckets.get(key) {
            if b.has_true && b.has_false {
                duplicate_conflicts_resolved += 1;
            }
            let eff = b.has_true;
            let rep_index = if eff { b.first_true_idx } else { b.first_false_idx };
            for &m_idx in &b.members {
                effective_labels[m_idx] = eff;
            }
            let site = UniqueSite {
                point: b.point,
                effective_label: eff,
                rep_index,
            };
            unique_sites.push(site.clone());
            sites_by_rep.insert(rep_index, site);
        }
    }

    let any_true = unique_sites.iter().any(|s| s.effective_label);
    let any_false = unique_sites.iter().any(|s| !s.effective_label);

    if !any_true || !any_false {
        let first_rep = unique_sites.first().map(|s| s.rep_index).unwrap_or(0);
        return Ok(CompressedWitnessResult {
            witness_indices: vec![first_rep],
            effective_labels,
            unique_site_count: unique_sites.len(),
            duplicate_conflicts_resolved,
            iterations_used: 1,
            max_iterations: n,
        });
    }

    let mut seed_true = 0_usize;
    let mut seed_false = 0_usize;
    let mut closest_dist_sq = f64::INFINITY;

    for st in &unique_sites {
        if !st.effective_label {
            continue;
        }
        for sf in &unique_sites {
            if sf.effective_label {
                continue;
            }
            let d_sq = st.point.dist_sq(&sf.point);
            if d_sq < closest_dist_sq {
                closest_dist_sq = d_sq;
                seed_true = st.rep_index;
                seed_false = sf.rep_index;
            }
        }
    }

    let mut active_set: BTreeSet<usize> = BTreeSet::new();
    active_set.insert(seed_true);
    active_set.insert(seed_false);
    let mut active_list: Vec<usize> = active_set.iter().copied().collect();

    let max_iterations = n;
    let mut iterations_used = 0_usize;

    for _ in 0..max_iterations {
        iterations_used += 1;
        let mut changed = false;
        for site in &unique_sites {
            if active_set.contains(&site.rep_index) {
                continue;
            }
            let pred = classify_by_witness_sites(&site.point, &sites_by_rep, &active_list);
            if pred != site.effective_label {
                active_set.insert(site.rep_index);
                active_list = active_set.iter().copied().collect();
                changed = true;
            }
        }
        if !changed {
            break;
        }
    }

    // Safe reverse redundancy pruning
    let candidates: Vec<usize> = active_list.iter().copied().rev().collect();
    for cand in candidates {
        if active_list.len() <= 2 {
            break;
        }
        let reduced: Vec<usize> = active_list.iter().copied().filter(|&x| x != cand).collect();
        let all_ok = unique_sites
            .iter()
            .all(|s| classify_by_witness_sites(&s.point, &sites_by_rep, &reduced) == s.effective_label);
        if all_ok {
            active_list = reduced;
        }
    }

    Ok(CompressedWitnessResult {
        witness_indices: active_list,
        effective_labels,
        unique_site_count: unique_sites.len(),
        duplicate_conflicts_resolved,
        iterations_used,
        max_iterations,
    })
}

// ---------------------------------------------------------------------------
// 3. 1-Lipschitz SDF Sphere-Tracing + Real Environmental Obstacle Primitives
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, PartialEq)]
pub enum SdfObstacle {
    AxisBox {
        id: String,
        label: String,
        center: Point3D,
        half_extents: Point3D,
    },
    VerticalCylinder {
        id: String,
        label: String,
        center: Point3D,
        radius: f64,
        half_height: f64,
    },
    HorizontalPlane {
        id: String,
        label: String,
        elevation_z: f64,
        half_thickness: f64,
        solid_below: bool,
    },
    Capsule3D {
        id: String,
        label: String,
        start: Point3D,
        end: Point3D,
        radius: f64,
    },
}

impl SdfObstacle {
    pub fn id(&self) -> &str {
        match self {
            Self::AxisBox { id, .. }
            | Self::VerticalCylinder { id, .. }
            | Self::HorizontalPlane { id, .. }
            | Self::Capsule3D { id, .. } => id,
        }
    }

    pub fn label(&self) -> &str {
        match self {
            Self::AxisBox { label, .. }
            | Self::VerticalCylinder { label, .. }
            | Self::HorizontalPlane { label, .. }
            | Self::Capsule3D { label, .. } => label,
        }
    }

    pub fn validate(&self) -> Result<(), ValidatorError> {
        match self {
            Self::AxisBox {
                id,
                center,
                half_extents,
                ..
            } => {
                if !center.is_finite()
                    || !half_extents.is_finite()
                    || half_extents.x < 0.0
                    || half_extents.y < 0.0
                    || half_extents.z < 0.0
                {
                    return Err(ValidatorError::InvalidSdfObstacle { id: id.clone() });
                }
            }
            Self::VerticalCylinder {
                id,
                center,
                radius,
                half_height,
                ..
            } => {
                if !center.is_finite()
                    || !radius.is_finite()
                    || *radius < 0.0
                    || !half_height.is_finite()
                    || *half_height < 0.0
                {
                    return Err(ValidatorError::InvalidSdfObstacle { id: id.clone() });
                }
            }
            Self::HorizontalPlane {
                id,
                elevation_z,
                half_thickness,
                ..
            } => {
                if !elevation_z.is_finite() || !half_thickness.is_finite() || *half_thickness < 0.0 {
                    return Err(ValidatorError::InvalidSdfObstacle { id: id.clone() });
                }
            }
            Self::Capsule3D {
                id,
                start,
                end,
                radius,
                ..
            } => {
                if !start.is_finite() || !end.is_finite() || !radius.is_finite() || *radius < 0.0 {
                    return Err(ValidatorError::InvalidSdfObstacle { id: id.clone() });
                }
            }
        }
        Ok(())
    }

    pub fn signed_distance(&self, p: &Point3D) -> Result<f64, ValidatorError> {
        self.validate()?;
        if !p.is_finite() {
            return Err(ValidatorError::NonFiniteCoordinate { index: 0 });
        }
        match self {
            Self::AxisBox {
                center,
                half_extents,
                ..
            } => {
                let qx = (p.x - center.x).abs() - half_extents.x;
                let qy = (p.y - center.y).abs() - half_extents.y;
                let qz = (p.z - center.z).abs() - half_extents.z;
                let ox = qx.max(0.0);
                let oy = qy.max(0.0);
                let oz = qz.max(0.0);
                let outside = (ox * ox + oy * oy + oz * oz).sqrt();
                let inside = qx.max(qy).max(qz).min(0.0);
                Ok(outside + inside)
            }
            Self::VerticalCylinder {
                center,
                radius,
                half_height,
                ..
            } => {
                let dr = (p.x - center.x).hypot(p.y - center.y) - *radius;
                let dz = (p.z - center.z).abs() - *half_height;
                let outside = dr.max(0.0).hypot(dz.max(0.0));
                let inside = dr.max(dz).min(0.0);
                Ok(outside + inside)
            }
            Self::HorizontalPlane {
                elevation_z,
                half_thickness,
                solid_below,
                ..
            } => {
                if *solid_below {
                    Ok(p.z - (*elevation_z + *half_thickness))
                } else {
                    Ok((p.z - *elevation_z).abs() - *half_thickness)
                }
            }
            Self::Capsule3D {
                start, end, radius, ..
            } => {
                let pax = p.x - start.x;
                let pay = p.y - start.y;
                let paz = p.z - start.z;
                let bax = end.x - start.x;
                let bay = end.y - start.y;
                let baz = end.z - start.z;
                let len_sq = bax * bax + bay * bay + baz * baz;
                if len_sq <= 1e-24 {
                    let dist = (pax * pax + pay * pay + paz * paz).sqrt();
                    return Ok(dist - *radius);
                }
                let h = ((pax * bax + pay * bay + paz * baz) / len_sq).clamp(0.0, 1.0);
                let rx = pax - bax * h;
                let ry = pay - bay * h;
                let rz = paz - baz * h;
                Ok((rx * rx + ry * ry + rz * rz).sqrt() - *radius)
            }
        }
    }
}

#[derive(Debug, Clone, Default)]
pub struct SdfObstacleScene {
    pub obstacles: Vec<SdfObstacle>,
}

#[derive(Debug, Clone, PartialEq)]
pub enum SdfTraceStatus {
    ConfirmedClear,
    ClearanceViolation,
    GrazingUnconfirmedMaxSteps,
}

#[derive(Debug, Clone, PartialEq)]
pub struct SdfSegmentTraceResult {
    pub safe: bool,
    pub status: SdfTraceStatus,
    pub min_observed_clearance_m: f64,
    pub required_clearance_m: f64,
    pub steps_used: usize,
    pub nearest_obstacle_id: Option<String>,
    pub nearest_obstacle_label: Option<String>,
}

impl SdfObstacleScene {
    pub fn evaluate(&self, p: &Point3D) -> Result<(f64, Option<usize>), ValidatorError> {
        if !p.is_finite() {
            return Err(ValidatorError::NonFiniteCoordinate { index: 0 });
        }
        for obs in &self.obstacles {
            obs.validate()?;
        }
        if self.obstacles.is_empty() {
            return Ok((f64::INFINITY, None));
        }
        let mut min_d = f64::INFINITY;
        let mut best_idx = None;
        for (idx, obs) in self.obstacles.iter().enumerate() {
            let d = obs.signed_distance(p)?;
            if d < min_d {
                min_d = d;
                best_idx = Some(idx);
            }
        }
        Ok((min_d, best_idx))
    }

    pub fn trace_segment_clearance(
        &self,
        start: &Point3D,
        end: &Point3D,
        min_clearance_m: f64,
        max_steps: usize,
    ) -> Result<SdfSegmentTraceResult, ValidatorError> {
        if !start.is_finite() {
            return Err(ValidatorError::NonFiniteCoordinate { index: 0 });
        }
        if !end.is_finite() {
            return Err(ValidatorError::NonFiniteCoordinate { index: 1 });
        }
        if !min_clearance_m.is_finite() || min_clearance_m < 0.0 {
            return Err(ValidatorError::InvalidSdfTraceParams);
        }
        if max_steps == 0 || max_steps > DEFAULT_SDF_MAX_STEPS {
            return Err(ValidatorError::InvalidSdfTraceParams);
        }
        for obs in &self.obstacles {
            obs.validate()?;
        }

        if self.obstacles.is_empty() {
            return Ok(SdfSegmentTraceResult {
                safe: true,
                status: SdfTraceStatus::ConfirmedClear,
                min_observed_clearance_m: f64::INFINITY,
                required_clearance_m: min_clearance_m,
                steps_used: 1,
                nearest_obstacle_id: None,
                nearest_obstacle_label: None,
            });
        }

        let dx = end.x - start.x;
        let dy = end.y - start.y;
        let dz = end.z - start.z;
        let total_len = (dx * dx + dy * dy + dz * dz).sqrt();

        if total_len <= 1e-12 {
            let (d, idx_opt) = self.evaluate(start)?;
            let safe = d >= min_clearance_m;
            return Ok(SdfSegmentTraceResult {
                safe,
                status: if safe {
                    SdfTraceStatus::ConfirmedClear
                } else {
                    SdfTraceStatus::ClearanceViolation
                },
                min_observed_clearance_m: d,
                required_clearance_m: min_clearance_m,
                steps_used: 1,
                nearest_obstacle_id: idx_opt.map(|i| self.obstacles[i].id().to_string()),
                nearest_obstacle_label: idx_opt.map(|i| self.obstacles[i].label().to_string()),
            });
        }

        let ux = dx / total_len;
        let uy = dy / total_len;
        let uz = dz / total_len;

        let mut t = 0.0_f64;
        let mut min_obs = f64::INFINITY;
        let mut nearest_idx: Option<usize> = None;
        let mut steps_used = 0_usize;

        while steps_used < max_steps {
            steps_used += 1;
            let probe = Point3D {
                x: start.x + ux * t,
                y: start.y + uy * t,
                z: start.z + uz * t,
            };
            let (d, cur_idx) = self.evaluate(&probe)?;
            if d < min_obs {
                min_obs = d;
                nearest_idx = cur_idx;
            }
            if d < min_clearance_m {
                return Ok(SdfSegmentTraceResult {
                    safe: false,
                    status: SdfTraceStatus::ClearanceViolation,
                    min_observed_clearance_m: min_obs,
                    required_clearance_m: min_clearance_m,
                    steps_used,
                    nearest_obstacle_id: nearest_idx.map(|i| self.obstacles[i].id().to_string()),
                    nearest_obstacle_label: nearest_idx
                        .map(|i| self.obstacles[i].label().to_string()),
                });
            }

            let excess = d - min_clearance_m;
            if t + excess >= total_len {
                let (end_d, end_idx) = self.evaluate(end)?;
                if end_d < min_obs {
                    min_obs = end_d;
                    nearest_idx = end_idx;
                }
                let safe = end_d >= min_clearance_m;
                return Ok(SdfSegmentTraceResult {
                    safe,
                    status: if safe {
                        SdfTraceStatus::ConfirmedClear
                    } else {
                        SdfTraceStatus::ClearanceViolation
                    },
                    min_observed_clearance_m: min_obs,
                    required_clearance_m: min_clearance_m,
                    steps_used,
                    nearest_obstacle_id: nearest_idx.map(|i| self.obstacles[i].id().to_string()),
                    nearest_obstacle_label: nearest_idx
                        .map(|i| self.obstacles[i].label().to_string()),
                });
            }

            if excess <= 1e-9 {
                return Ok(SdfSegmentTraceResult {
                    safe: false,
                    status: SdfTraceStatus::GrazingUnconfirmedMaxSteps,
                    min_observed_clearance_m: min_obs,
                    required_clearance_m: min_clearance_m,
                    steps_used,
                    nearest_obstacle_id: nearest_idx.map(|i| self.obstacles[i].id().to_string()),
                    nearest_obstacle_label: nearest_idx
                        .map(|i| self.obstacles[i].label().to_string()),
                });
            }

            t += excess;
        }

        Ok(SdfSegmentTraceResult {
            safe: false,
            status: SdfTraceStatus::GrazingUnconfirmedMaxSteps,
            min_observed_clearance_m: min_obs,
            required_clearance_m: min_clearance_m,
            steps_used,
            nearest_obstacle_id: nearest_idx.map(|i| self.obstacles[i].id().to_string()),
            nearest_obstacle_label: nearest_idx.map(|i| self.obstacles[i].label().to_string()),
        })
    }
}

#[derive(Debug, Clone)]
pub struct TwinElementObstacleInput {
    pub id: String,
    pub label: String,
    pub family: String,
    pub position: Point3D,
    pub width: f64,
    pub depth: f64,
    pub height: f64,
    pub capsule_end: Option<Point3D>,
    pub cylindrical_hint: bool,
}

pub fn build_sdf_scene_from_twin_elements(
    elements: &[TwinElementObstacleInput],
) -> Result<SdfObstacleScene, ValidatorError> {
    let mut obstacles = Vec::new();
    for el in elements {
        if el.family == "soil_stratum" || el.family == "contaminant_plume" {
            continue;
        }
        if !el.position.is_finite()
            || !el.width.is_finite()
            || el.width <= 0.0
            || !el.depth.is_finite()
            || el.depth <= 0.0
            || !el.height.is_finite()
            || el.height <= 0.0
        {
            return Err(ValidatorError::InvalidSdfObstacle { id: el.id.clone() });
        }
        if let Some(end_pt) = el.capsule_end {
            let obs = SdfObstacle::Capsule3D {
                id: el.id.clone(),
                label: el.label.clone(),
                start: el.position,
                end: end_pt,
                radius: el.width.min(el.depth) * 0.5,
            };
            obs.validate()?;
            obstacles.push(obs);
        } else if el.family == "monitoring_well"
            || el.family == "emission_source"
            || el.cylindrical_hint
        {
            let center_z = if el.position.z == 0.0 {
                el.height * 0.5
            } else {
                el.position.z
            };
            let obs = SdfObstacle::VerticalCylinder {
                id: el.id.clone(),
                label: el.label.clone(),
                center: Point3D {
                    x: el.position.x,
                    y: el.position.y,
                    z: center_z,
                },
                radius: el.width.min(el.depth) * 0.5,
                half_height: el.height * 0.5,
            };
            obs.validate()?;
            obstacles.push(obs);
        } else {
            let center_z = if el.position.z == 0.0 {
                el.height * 0.5
            } else {
                el.position.z
            };
            let obs = SdfObstacle::AxisBox {
                id: el.id.clone(),
                label: el.label.clone(),
                center: Point3D {
                    x: el.position.x,
                    y: el.position.y,
                    z: center_z,
                },
                half_extents: Point3D {
                    x: el.width * 0.5,
                    y: el.depth * 0.5,
                    z: el.height * 0.5,
                },
            };
            obs.validate()?;
            obstacles.push(obs);
        }
    }
    Ok(SdfObstacleScene { obstacles })
}

// ---------------------------------------------------------------------------
// 4. Fused-Witness Scores + Deterministic xorshift32 Permutation Calibration
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, PartialEq)]
pub struct FusedWitnessResult {
    pub scores: Vec<f64>,
    pub max_divergence_score: f64,
    pub max_divergence_index: usize,
    pub most_divergent_label: String,
    pub calibrated_p_value: f64,
    pub valid_bandwidths: Vec<f64>,
    pub human_summary_pt_br: String,
}

fn validate_matrix_dim(
    rows: &[Vec<f64>],
    expected_dim: usize,
) -> Result<(), ValidatorError> {
    if rows.is_empty() {
        return Err(ValidatorError::EmptyWitnessDataset);
    }
    for (r_idx, row) in rows.iter().enumerate() {
        if row.len() != expected_dim {
            return Err(ValidatorError::DimensionMismatch {
                expected: expected_dim,
                actual: row.len(),
            });
        }
        if row.iter().any(|v| !v.is_finite()) {
            return Err(ValidatorError::NonFiniteCoordinate { index: r_idx });
        }
    }
    Ok(())
}

fn xorshift32_next(mut state: u32) -> u32 {
    if state == 0 {
        state = 0x9E37_79B9;
    }
    state ^= state << 13;
    state ^= state >> 17;
    state ^= state << 5;
    state
}

fn evaluate_fused_kernel_tensor(
    kernel_tensor: &[Vec<Vec<f64>>],
    perm: &[usize],
    n_ref: usize,
    temp: f64,
) -> (Vec<f64>, f64, usize) {
    let num_bw = kernel_tensor.len();
    let num_q = kernel_tensor[0].len();
    let n_total = perm.len();
    let n_tel = n_total - n_ref;
    let inv_ref = 1.0 / (n_ref as f64);
    let inv_tel = 1.0 / (n_tel as f64);

    let mut scores = vec![0.0_f64; num_q];
    let mut scaled_buf = vec![0.0_f64; num_bw];
    let mut max_score = -1.0_f64;
    let mut max_idx = 0_usize;

    for q in 0..num_q {
        let mut max_scaled = f64::NEG_INFINITY;
        for m in 0..num_bw {
            let k_row = &kernel_tensor[m][q];
            let mut sum_ref = 0.0_f64;
            for &idx in &perm[..n_ref] {
                sum_ref += k_row[idx];
            }
            let mut sum_tel = 0.0_f64;
            for &idx in &perm[n_ref..] {
                sum_tel += k_row[idx];
            }
            let w = (sum_ref * inv_ref - sum_tel * inv_tel).abs();
            let s = w / temp;
            scaled_buf[m] = s;
            if s > max_scaled {
                max_scaled = s;
            }
        }
        let mut exp_sum = 0.0_f64;
        for &s in &scaled_buf {
            exp_sum += (s - max_scaled).exp();
        }
        let fused = (temp * (max_scaled + (exp_sum / (num_bw as f64)).ln())).max(0.0);
        scores[q] = fused;
        if fused > max_score {
            max_score = fused;
            max_idx = q;
        }
    }

    (scores, max_score, max_idx)
}

pub fn compute_fused_witness_scores(
    twin_reference: &[Vec<f64>],
    field_telemetry: &[Vec<f64>],
    query_points: &[Vec<f64>],
    query_labels: Option<&[String]>,
    bandwidths: &[f64],
    logsumexp_temp: f64,
    seed: u32,
    num_permutations: usize,
) -> Result<FusedWitnessResult, ValidatorError> {
    let first = twin_reference
        .first()
        .ok_or(ValidatorError::EmptyWitnessDataset)?;
    if first.is_empty() {
        return Err(ValidatorError::DimensionMismatch {
            expected: 1,
            actual: 0,
        });
    }
    let dim = first.len();

    validate_matrix_dim(twin_reference, dim)?;
    validate_matrix_dim(field_telemetry, dim)?;
    validate_matrix_dim(query_points, dim)?;

    if let Some(labels) = query_labels {
        if !labels.is_empty() && labels.len() != query_points.len() {
            return Err(ValidatorError::DimensionMismatch {
                expected: query_points.len(),
                actual: labels.len(),
            });
        }
    }

    if !logsumexp_temp.is_finite() || logsumexp_temp <= 0.0 {
        return Err(ValidatorError::InvalidLogSumExpTemp);
    }

    let valid_bandwidths: Vec<f64> = bandwidths
        .iter()
        .copied()
        .filter(|bw| bw.is_finite() && *bw > 1e-12)
        .collect();
    if valid_bandwidths.is_empty() {
        return Err(ValidatorError::NoValidBandwidths);
    }
    if num_permutations == 0 || num_permutations > 4096 {
        return Err(ValidatorError::InvalidIterationCount);
    }

    let n_ref = twin_reference.len();
    let n_total = n_ref + field_telemetry.len();
    let mut pooled: Vec<&[f64]> = Vec::with_capacity(n_total);
    for r in twin_reference {
        pooled.push(r.as_slice());
    }
    for t in field_telemetry {
        pooled.push(t.as_slice());
    }

    let mut kernel_tensor: Vec<Vec<Vec<f64>>> = Vec::with_capacity(valid_bandwidths.len());
    for &sigma in &valid_bandwidths {
        let inv_two_sigma_sq = 1.0 / (2.0 * sigma * sigma);
        let mut per_query: Vec<Vec<f64>> = Vec::with_capacity(query_points.len());
        for q_vec in query_points {
            let mut row = Vec::with_capacity(n_total);
            for p_vec in &pooled {
                let mut dist_sq = 0.0_f64;
                for c in 0..dim {
                    let diff = q_vec[c] - p_vec[c];
                    dist_sq += diff * diff;
                }
                row.push((-dist_sq * inv_two_sigma_sq).exp());
            }
            per_query.push(row);
        }
        kernel_tensor.push(per_query);
    }

    let identity: Vec<usize> = (0..n_total).collect();
    let (obs_scores, obs_max, obs_max_idx) =
        evaluate_fused_kernel_tensor(&kernel_tensor, &identity, n_ref, logsumexp_temp);

    let mut prng = if seed == 0 { DEFAULT_FUSED_SEED } else { seed };
    let mut perm = identity;
    let mut exceed_count = 0_usize;

    for _ in 0..num_permutations {
        for i in (1..n_total).rev() {
            prng = xorshift32_next(prng);
            let j = (prng as usize) % (i + 1);
            perm.swap(i, j);
        }
        let (_, perm_max, _) =
            evaluate_fused_kernel_tensor(&kernel_tensor, &perm, n_ref, logsumexp_temp);
        if perm_max + 1e-12 >= obs_max {
            exceed_count += 1;
        }
    }

    let calibrated_p_value = ((1 + exceed_count) as f64) / ((1 + num_permutations) as f64);
    let top_label = query_labels
        .and_then(|lbls| lbls.get(obs_max_idx))
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| format!("Ponto #{}", obs_max_idx + 1));

    let significant = calibrated_p_value <= 0.05 && obs_max >= 0.05;
    let human_summary_pt_br = if significant {
        format!(
            "Alerta de descolamento entre modelo e campo: o ponto \"{}\" apresentou a maior diferença frente às medições reais de campo (desvio {:.1}%, chance de variação casual de {:.1}%).",
            top_label,
            obs_max * 100.0,
            calibrated_p_value * 100.0
        )
    } else {
        format!(
            "Modelo alinhado às medições de campo: nenhuma diferença relevante detectada; maior oscilação em \"{}\" (desvio {:.1}%, compatível com variação normal de {:.1}%).",
            top_label,
            obs_max * 100.0,
            calibrated_p_value * 100.0
        )
    };

    Ok(FusedWitnessResult {
        scores: obs_scores,
        max_divergence_score: obs_max,
        max_divergence_index: obs_max_idx,
        most_divergent_label: top_label,
        calibrated_p_value,
        valid_bandwidths,
        human_summary_pt_br,
    })
}

// ---------------------------------------------------------------------------
// 5. Subadditive Prophet Dispatcher (Samuel-Cahn + Shared Zone Synergy Cents)
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ProphetTask {
    pub task_id: String,
    pub zone_id: String,
    pub gross_value_cents: i64,
    pub standalone_execution_cost_cents: i64,
    pub base_mobilization_cost_cents: i64,
    pub synergy_discount_bps: u32,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ProphetDispatchDecision {
    pub task_id: String,
    pub zone_id: String,
    pub accepted: bool,
    pub zone_already_mobilized: bool,
    pub mobilization_discount_cents: i64,
    pub effective_cost_cents: i64,
    pub net_surplus_cents: i64,
    pub threshold_tau_cents: i64,
    pub remaining_budget_after_cents: i64,
}

#[derive(Debug, Clone)]
pub struct SubadditiveProphetDispatcher {
    total_budget_cents: i64,
    max_expected_net_surplus_cents: i64,
    spent_cents: i64,
    mobilized_zones: BTreeSet<String>,
}

impl SubadditiveProphetDispatcher {
    pub fn new(
        total_budget_cents: i64,
        max_expected_net_surplus_cents: i64,
    ) -> Result<Self, ValidatorError> {
        if total_budget_cents < 0 || max_expected_net_surplus_cents < 0 {
            return Err(ValidatorError::InvalidProphetConfig);
        }
        Ok(Self {
            total_budget_cents,
            max_expected_net_surplus_cents,
            spent_cents: 0,
            mobilized_zones: BTreeSet::new(),
        })
    }

    pub fn spent_cents(&self) -> i64 {
        self.spent_cents
    }

    pub fn remaining_budget_cents(&self) -> i64 {
        self.total_budget_cents - self.spent_cents
    }

    /// Real Samuel-Cahn competitive stopping threshold:
    /// `round(0.5 * max_expected_net_surplus_cents * (2 - remaining_fraction))`
    /// evaluated in exact i128 integer arithmetic.
    pub fn current_threshold_tau_cents(&self) -> i64 {
        let m = self.max_expected_net_surplus_cents as i128;
        if self.total_budget_cents == 0 {
            return ((m + 1) / 2) as i64;
        }
        let b_tot = self.total_budget_cents as i128;
        let spent = self.spent_cents as i128;
        let denom = 2 * b_tot;
        let numer = m * (b_tot + spent) + b_tot;
        (numer / denom) as i64
    }

    pub fn evaluate_and_dispatch(
        &mut self,
        task: &ProphetTask,
    ) -> Result<ProphetDispatchDecision, ValidatorError> {
        if task.task_id.trim().is_empty()
            || task.zone_id.trim().is_empty()
            || task.gross_value_cents < 0
            || task.standalone_execution_cost_cents < 0
            || task.base_mobilization_cost_cents < 0
            || task.synergy_discount_bps > 10_000
        {
            return Err(ValidatorError::InvalidProphetTask);
        }

        let clean_zone = task.zone_id.trim().to_string();
        let zone_already_mobilized = self.mobilized_zones.contains(&clean_zone);
        let mobilization_discount_cents = if zone_already_mobilized {
            (((task.base_mobilization_cost_cents as i128) * (task.synergy_discount_bps as i128))
                / 10_000_i128) as i64
        } else {
            0
        };
        let eff_mob = task.base_mobilization_cost_cents - mobilization_discount_cents;
        let effective_cost_cents = task
            .standalone_execution_cost_cents
            .checked_add(eff_mob)
            .ok_or(ValidatorError::ArithmeticOverflow)?;
        let net_surplus_cents = task.gross_value_cents - effective_cost_cents;
        let threshold_tau_cents = self.current_threshold_tau_cents();

        let accepted = effective_cost_cents <= self.remaining_budget_cents()
            && net_surplus_cents >= threshold_tau_cents
            && net_surplus_cents >= 0;

        if accepted {
            self.spent_cents += effective_cost_cents;
            self.mobilized_zones.insert(clean_zone.clone());
        }

        Ok(ProphetDispatchDecision {
            task_id: task.task_id.trim().to_string(),
            zone_id: clean_zone,
            accepted,
            zone_already_mobilized,
            mobilization_discount_cents,
            effective_cost_cents,
            net_surplus_cents,
            threshold_tau_cents,
            remaining_budget_after_cents: self.remaining_budget_cents(),
        })
    }
}

// ---------------------------------------------------------------------------
// 6. Minimax Fictitious Play with Exact Duality Gap
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, PartialEq)]
pub struct MinimaxResult {
    pub action_weights: Vec<f64>,
    pub scenario_weights: Vec<f64>,
    pub upper_bound_loss: f64,
    pub lower_bound_loss: f64,
    pub duality_gap: f64,
    pub iterations: usize,
}

fn evaluate_saddle_bounds(
    loss_matrix: &[Vec<f64>],
    action_weights: &[f64],
    scenario_weights: &[f64],
) -> (f64, f64, f64) {
    let m = loss_matrix.len();
    let k = loss_matrix[0].len();

    let mut upper_bound = f64::NEG_INFINITY;
    for j in 0..k {
        let mut col_sum = 0.0_f64;
        for i in 0..m {
            col_sum += action_weights[i] * loss_matrix[i][j];
        }
        if col_sum > upper_bound {
            upper_bound = col_sum;
        }
    }

    let mut lower_bound = f64::INFINITY;
    for row in loss_matrix {
        let mut row_sum = 0.0_f64;
        for j in 0..k {
            row_sum += row[j] * scenario_weights[j];
        }
        if row_sum < lower_bound {
            lower_bound = row_sum;
        }
    }

    let gap = (upper_bound - lower_bound).max(0.0);
    (upper_bound, lower_bound, gap)
}

pub fn fictitious_play_minimax(
    loss_matrix: &[Vec<f64>],
    iterations: usize,
) -> Result<MinimaxResult, ValidatorError> {
    if loss_matrix.is_empty() {
        return Err(ValidatorError::EmptyOrJaggedLossMatrix);
    }
    let m = loss_matrix.len();
    let k = loss_matrix[0].len();
    if k == 0 {
        return Err(ValidatorError::EmptyOrJaggedLossMatrix);
    }
    for (i, row) in loss_matrix.iter().enumerate() {
        if row.len() != k {
            return Err(ValidatorError::EmptyOrJaggedLossMatrix);
        }
        for (j, &val) in row.iter().enumerate() {
            if !val.is_finite() {
                return Err(ValidatorError::NonFiniteLossEntry { row: i, col: j });
            }
        }
    }
    if iterations == 0 || iterations > 100_000 {
        return Err(ValidatorError::InvalidIterationCount);
    }

    let mut init_action = 0_usize;
    let mut best_pure_worst = f64::INFINITY;
    for (i, row) in loss_matrix.iter().enumerate() {
        let mut row_max = f64::NEG_INFINITY;
        for &v in row {
            if v > row_max {
                row_max = v;
            }
        }
        if row_max < best_pure_worst {
            best_pure_worst = row_max;
            init_action = i;
        }
    }

    let mut init_scenario = 0_usize;
    let mut init_worst_val = f64::NEG_INFINITY;
    for (j, &v) in loss_matrix[init_action].iter().enumerate() {
        if v > init_worst_val {
            init_worst_val = v;
            init_scenario = j;
        }
    }

    let mut action_counts = vec![0.0_f64; m];
    let mut scenario_counts = vec![0.0_f64; k];
    let mut cum_row_loss = vec![0.0_f64; m];
    let mut cum_col_loss = vec![0.0_f64; k];

    action_counts[init_action] = 1.0;
    scenario_counts[init_scenario] = 1.0;
    for j in 0..k {
        cum_col_loss[j] = loss_matrix[init_action][j];
    }
    for i in 0..m {
        cum_row_loss[i] = loss_matrix[i][init_scenario];
    }

    let mut best_action_weights = action_counts.clone();
    let mut best_scenario_weights = scenario_counts.clone();
    let (mut best_upper, mut best_lower, mut best_gap) =
        evaluate_saddle_bounds(loss_matrix, &best_action_weights, &best_scenario_weights);

    let mut cur_action_w = vec![0.0_f64; m];
    let mut cur_scenario_w = vec![0.0_f64; k];

    for step in 2..=iterations {
        let mut next_action = 0_usize;
        let mut min_cum = cum_row_loss[0];
        for (i, &val) in cum_row_loss.iter().enumerate().skip(1) {
            if val < min_cum {
                min_cum = val;
                next_action = i;
            }
        }
        action_counts[next_action] += 1.0;
        for j in 0..k {
            cum_col_loss[j] += loss_matrix[next_action][j];
        }

        let mut next_scenario = 0_usize;
        let mut max_cum = cum_col_loss[0];
        for (j, &val) in cum_col_loss.iter().enumerate().skip(1) {
            if val > max_cum {
                max_cum = val;
                next_scenario = j;
            }
        }
        scenario_counts[next_scenario] += 1.0;
        for i in 0..m {
            cum_row_loss[i] += loss_matrix[i][next_scenario];
        }

        let inv_step = 1.0 / (step as f64);
        let mut max_col_avg = f64::NEG_INFINITY;
        for &c in &cum_col_loss {
            let avg = c * inv_step;
            if avg > max_col_avg {
                max_col_avg = avg;
            }
        }
        let mut min_row_avg = f64::INFINITY;
        for &r in &cum_row_loss {
            let avg = r * inv_step;
            if avg < min_row_avg {
                min_row_avg = avg;
            }
        }
        let approx_gap = (max_col_avg - min_row_avg).max(0.0);
        if approx_gap + 1e-15 < best_gap {
            for i in 0..m {
                cur_action_w[i] = action_counts[i] * inv_step;
            }
            for j in 0..k {
                cur_scenario_w[j] = scenario_counts[j] * inv_step;
            }
            let (cand_u, cand_l, cand_g) =
                evaluate_saddle_bounds(loss_matrix, &cur_action_w, &cur_scenario_w);
            if cand_g <= best_gap {
                best_action_weights.clone_from(&cur_action_w);
                best_scenario_weights.clone_from(&cur_scenario_w);
                best_upper = cand_u;
                best_lower = cand_l;
                best_gap = cand_g;
            }
        }
    }

    Ok(MinimaxResult {
        action_weights: best_action_weights,
        scenario_weights: best_scenario_weights,
        upper_bound_loss: best_upper,
        lower_bound_loss: best_lower,
        duality_gap: best_gap,
        iterations,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn defect1_verid_exact_mass_conservation_and_bounds() {
        let out = verid_dry_run_protocol(&VeridDryRunInput {
            src_volume_units: 3,
            src_capacity_units: 10,
            src_solute_mass_fg: 10,
            dst_volume_units: 2,
            dst_capacity_units: 10,
            dst_solute_mass_fg: 5,
            requested_transfer_volume_units: 1,
        })
        .expect("valid dry-run");

        assert_eq!(out.actual_transfer_volume_units, 1);
        assert_eq!(out.transferred_solute_mass_fg, 3);
        assert_eq!(out.rounding_remainder_fg, 1);
        assert_eq!(out.src_solute_mass_after_fg + out.dst_solute_mass_after_fg, 15);
        assert_eq!(out.src_volume_after_units + out.dst_volume_after_units, 5);

        assert_eq!(
            verid_dry_run_protocol(&VeridDryRunInput {
                src_volume_units: 1,
                src_capacity_units: 10,
                src_solute_mass_fg: -1,
                dst_volume_units: 0,
                dst_capacity_units: 10,
                dst_solute_mass_fg: 0,
                requested_transfer_volume_units: 1,
            }),
            Err(ValidatorError::NegativeMass)
        );
    }

    #[test]
    fn defect2_compress_boundary_witnesses_handles_empty_nan_and_duplicate_conflicts() {
        let empty = compress_boundary_witnesses(&[]).expect("empty ok");
        assert!(empty.witness_indices.is_empty());

        let unanimous = compress_boundary_witnesses(&[
            LabeledSpatialWitness {
                point: Point3D { x: 0.0, y: 0.0, z: 0.0 },
                exceeded: false,
            },
            LabeledSpatialWitness {
                point: Point3D { x: 5.0, y: 0.0, z: 0.0 },
                exceeded: false,
            },
        ])
        .expect("unanimous ok");
        assert_eq!(unanimous.witness_indices, vec![0]);

        let nan_err = compress_boundary_witnesses(&[LabeledSpatialWitness {
            point: Point3D {
                x: f64::NAN,
                y: 0.0,
                z: 0.0,
            },
            exceeded: false,
        }]);
        assert_eq!(nan_err, Err(ValidatorError::NonFiniteCoordinate { index: 0 }));

        // Opposite labels at exact same (x,y,z): conservative true prevails without infinite loop
        let dup = compress_boundary_witnesses(&[
            LabeledSpatialWitness {
                point: Point3D { x: 10.0, y: 10.0, z: -4.0 },
                exceeded: false,
            },
            LabeledSpatialWitness {
                point: Point3D { x: 10.0, y: 10.0, z: -4.0 },
                exceeded: true,
            },
            LabeledSpatialWitness {
                point: Point3D { x: 30.0, y: 10.0, z: -4.0 },
                exceeded: false,
            },
        ])
        .expect("duplicate conflict resolved");
        assert_eq!(dup.duplicate_conflicts_resolved, 1);
        assert!(dup.effective_labels[0]);
        assert!(dup.effective_labels[1]);
        assert!(!dup.effective_labels[2]);
        assert!(dup.iterations_used <= dup.max_iterations);
    }

    #[test]
    fn defect3_sdf_sphere_tracing_capsule3d_and_grazing_rejection() {
        let scene = SdfObstacleScene {
            obstacles: vec![SdfObstacle::Capsule3D {
                id: "pipe-1".to_string(),
                label: "Adutora Enterrada".to_string(),
                start: Point3D { x: -10.0, y: 5.0, z: -3.0 },
                end: Point3D { x: 10.0, y: 5.0, z: -3.0 },
                radius: 1.0,
            }],
        };

        // Safe borehole at (0, 0) -> distance to y=5 pipe of radius 1 is 4.0m >= 1.5m
        let clear = scene
            .trace_segment_clearance(
                &Point3D { x: 0.0, y: 0.0, z: 0.0 },
                &Point3D { x: 0.0, y: 0.0, z: -8.0 },
                1.5,
                256,
            )
            .expect("valid trace");
        assert!(clear.safe);
        assert_eq!(clear.status, SdfTraceStatus::ConfirmedClear);

        // Grazing tangent line along y = 2.5, z = -3.0 where distance to pipe (y=5, r=1) is exactly 1.5m == min_clearance
        let grazing = scene
            .trace_segment_clearance(
                &Point3D { x: -5.0, y: 2.5, z: -3.0 },
                &Point3D { x: 5.0, y: 2.5, z: -3.0 },
                1.5,
                256,
            )
            .expect("valid grazing trace");
        assert!(!grazing.safe);
        assert_eq!(grazing.status, SdfTraceStatus::GrazingUnconfirmedMaxSteps);
    }

    #[test]
    fn defect4_fused_witness_dimension_checks_and_permutation_p_value() {
        let bad_dim = compute_fused_witness_scores(
            &[vec![0.0, 0.0]],
            &[vec![0.0, 0.0, 1.0]],
            &[vec![0.0, 0.0]],
            None,
            &[1.0],
            0.25,
            DEFAULT_FUSED_SEED,
            128,
        );
        assert_eq!(
            bad_dim,
            Err(ValidatorError::DimensionMismatch {
                expected: 2,
                actual: 3
            })
        );

        let ref_pts: Vec<Vec<f64>> = (0..12).map(|i| vec![(i as f64) * 0.1, 1.0]).collect();
        let tel_pts: Vec<Vec<f64>> = (0..12).map(|i| vec![10.0 + (i as f64) * 0.1, 50.0]).collect();
        let queries = vec![vec![0.5, 1.0], vec![10.5, 50.0]];
        let labels = vec!["PM-01".to_string(), "PM-02".to_string()];

        let res = compute_fused_witness_scores(
            &ref_pts,
            &tel_pts,
            &queries,
            Some(&labels),
            &[-1.0, f64::NAN, 0.0, 2.0, 5.0],
            0.2,
            DEFAULT_FUSED_SEED,
            128,
        )
        .expect("valid fused witness");
        assert_eq!(res.valid_bandwidths, vec![2.0, 5.0]);
        assert!(res.calibrated_p_value < 0.05);
        assert!(res.human_summary_pt_br.contains("PM-"));
    }

    #[test]
    fn defect5_prophet_dispatcher_samuel_cahn_and_zone_synergy() {
        let mut disp = SubadditiveProphetDispatcher::new(100_000, 20_000).expect("valid config");
        assert_eq!(disp.current_threshold_tau_cents(), 10_000); // exact 0.5 * 20_000

        let first = disp
            .evaluate_and_dispatch(&ProphetTask {
                task_id: "t1".to_string(),
                zone_id: "zona-norte".to_string(),
                gross_value_cents: 55_000,
                standalone_execution_cost_cents: 25_000,
                base_mobilization_cost_cents: 15_000,
                synergy_discount_bps: 8_000,
            })
            .expect("t1 ok");
        assert!(first.accepted);
        assert_eq!(first.effective_cost_cents, 40_000);

        // Second task in zona-norte gets 80% mobilization discount (12_000 cents saved!)
        let second = disp
            .evaluate_and_dispatch(&ProphetTask {
                task_id: "t2".to_string(),
                zone_id: "zona-norte".to_string(),
                gross_value_cents: 45_000,
                standalone_execution_cost_cents: 25_000,
                base_mobilization_cost_cents: 15_000,
                synergy_discount_bps: 8_000,
            })
            .expect("t2 ok");
        assert!(second.zone_already_mobilized);
        assert_eq!(second.mobilization_discount_cents, 12_000);
        assert_eq!(second.effective_cost_cents, 28_000);
        assert!(second.accepted);
    }

    #[test]
    fn defect6_fictitious_play_minimax_monotone_duality_gap() {
        let matrix = vec![vec![5.0, 1.0], vec![2.0, 7.0]];
        let r1 = fictitious_play_minimax(&matrix, 1).expect("1 iter");
        let r20 = fictitious_play_minimax(&matrix, 20).expect("20 iters");
        let r400 = fictitious_play_minimax(&matrix, 400).expect("400 iters");

        assert!(r1.duality_gap >= r20.duality_gap);
        assert!(r20.duality_gap >= r400.duality_gap);
        assert!(r400.duality_gap >= 0.0 && r400.duality_gap < 0.05);
    }
}
