// Rig Universal Zero-GC para o Masculino Integral (Folha 1 & Folha 2 sincronizadas em 1 esqueleto único)
// Hierarquia LBS (Torso -> Cabeça / Ombro -> Cotovelo -> Mão / Dedos; Quadril -> Joelho -> Tornozelo -> Pé)
// Pesos em partição contínua da unidade (soma = 1) -> zero rasgos articulares em Andar, Braços e Falar.

import * as T from 'three';
import { clamp, mix, RIG_META, smooth } from './math-pchip.mjs';

const DEG = Math.PI / 180;
const _v = new T.Vector3();
const _v0 = new T.Vector3();
const _v1 = new T.Vector3();
const _v2 = new T.Vector3();
const _axis = new T.Vector3();
const _q = new T.Quaternion();
const _e = new T.Euler(0, 0, 0, 'YXZ');
const _tPos = new T.Matrix4();
const _tNeg = new T.Matrix4();
const _mRot = new T.Matrix4();

const _mHead = new T.Matrix4();
const _mHeadW = new T.Matrix4();
const _mTorso = new T.Matrix4();
const _mShL = new T.Matrix4();
const _mShR = new T.Matrix4();
const _mElL = new T.Matrix4();
const _mElR = new T.Matrix4();
const _mShWL = new T.Matrix4();
const _mShWR = new T.Matrix4();
const _mElWL = new T.Matrix4();
const _mElWR = new T.Matrix4();

const _mHipL = new T.Matrix4();
const _mHipR = new T.Matrix4();
const _mKnL = new T.Matrix4();
const _mKnR = new T.Matrix4();
const _mKnWL = new T.Matrix4();
const _mKnWR = new T.Matrix4();
const _mAnkL = new T.Matrix4();
const _mAnkR = new T.Matrix4();
const _mAnkWL = new T.Matrix4();
const _mAnkWR = new T.Matrix4();

function makePivotMat(out, px, py, pz, q) {
  _tPos.makeTranslation(px, py, pz);
  _tNeg.makeTranslation(-px, -py, -pz);
  _mRot.makeRotationFromQuaternion(q);
  out.copy(_tPos).multiply(_mRot).multiply(_tNeg);
}

function makeAxisPivotMat(out, pivot, axis, angleRad) {
  _axis.set(axis[0], axis[1], axis[2]).normalize();
  _q.setFromAxisAngle(_axis, angleRad);
  makePivotMat(out, pivot[0], pivot[1], pivot[2], _q);
}

export const DEFAULT_POSE = {
  action: 'repouso',
  torsoYaw: 0,
  torsoPitch: 0,
  shoulder: 0,
  elbow: 0,
  fingerCurl: 0.08,
  headYaw: 0,
  headPitch: 0,
  mouthOpen: 0,
  smile: 0,
  blinkL: 0,
  blinkR: 0,
  lookX: 0,
  lookY: 0,
};

export function bindMaleRig(parts, meta) {
  const handMeta = meta.hands || { left: { fingers: [] }, right: { fingers: [] } };
  const headPivot = RIG_META.headPivot;
  const mouthY = RIG_META.mouthY;

  const entries = [];
  for (const [name, obj] of Object.entries(parts)) {
    const pos = obj.geometry.attributes.position;
    const count = pos.count;
    const rest = new Float32Array(pos.array);

    const isFace = ['cabelo', 'sobrancelhas', 'sclera', 'olhos', 'pupila', 'brilho', 'palpebraL', 'palpebraR', 'ciliosL', 'ciliosR', 'boca', 'labios'].includes(name);
    const isEye = name === 'olhos' || name === 'pupila' || name === 'brilho';
    const isFlap = name === 'palpebraL' || name === 'palpebraR';
    const isLash = name === 'ciliosL' || name === 'ciliosR';
    const isHand = name === 'maoL' || name === 'unhasMaoL' || name === 'maoR' || name === 'unhasMaoR';
    const isArm = name === 'bracoL' || name === 'bracoR' || name === 'blazerMangaL' || name === 'blazerMangaR';
    const isSideFoot = name === 'peL' || name === 'unhasPeL' || name === 'chineloL' || name === 'tenisL'
      || name === 'peR' || name === 'unhasPeR' || name === 'chineloR' || name === 'tenisR';
    const fixedSide = name.endsWith('L') ? -1 : name.endsWith('R') ? 1 : 0;

    let fIdx = null;
    let fDist = null;
    if (isHand) {
      fIdx = new Int8Array(count).fill(-1);
      fDist = new Float32Array(count);
      const list = fixedSide < 0 ? handMeta.left.fingers : handMeta.right.fingers;
      for (let i = 0; i < count; i++) {
        const px = rest[3 * i], py = rest[3 * i + 1];
        let best = -1;
        let bestScore = 9999;
        for (let k = 0; k < list.length; k++) {
          const f = list[k];
          const dx = px - f.knuckle[0];
          const isThumb = k === 0;
          const reach = isThumb ? (Math.abs(dx) + Math.max(0, f.knuckle[1] - py) * 0.7) : (f.knuckle[1] - py);
          if (reach < -6) continue;
          const score = isThumb ? (Math.abs(px) > Math.abs(f.knuckle[0]) - 6 && py > RIG_META.wristL[1] - 96 ? Math.abs(py - (f.knuckle[1] - 25)) : 999) : Math.abs(dx);
          if (score < bestScore && (isThumb ? score < 46 : Math.abs(dx) < 12.5)) {
            bestScore = score;
            best = k;
            fDist[i] = smooth(0, isThumb ? 62 : 76, reach);
          }
        }
        fIdx[i] = best;
      }
    }

    entries.push({
      name,
      pos,
      rest,
      count,
      isFace,
      isEye,
      isFlap,
      isLash,
      isHand,
      isArm,
      isSideFoot,
      fixedSide,
      fIdx,
      fDist,
    });
  }

  const fMatsL = [0, 1, 2, 3, 4].map(() => new T.Matrix4());
  const fMatsR = [0, 1, 2, 3, 4].map(() => new T.Matrix4());

  function applyPose(pose, tSec = 0) {
    const act = pose.action || 'repouso';
    const isWalk = act === 'andar';
    const isTalk = act === 'falar';
    const isArms = act === 'bracos';

    const wave = tSec * Math.PI * 1.65;
    const sw = isWalk ? Math.sin(wave) : 0;
    const cw = isWalk ? Math.cos(wave) : 0;

    // Cadeia Superior: Torso -> Cabeça / Ombro -> Cotovelo
    const torsoYaw = (pose.torsoYaw || 0) * DEG + (isWalk ? -0.09 * sw : 0);
    const torsoPitch = (pose.torsoPitch || 0) * DEG + (isWalk ? 0.04 : 0);
    _e.set(torsoPitch, torsoYaw, 0, 'YXZ');
    _q.setFromEuler(_e);
    makePivotMat(_mTorso, RIG_META.waistPivot[0], RIG_META.waistPivot[1], RIG_META.waistPivot[2], _q);

    const headYaw = (pose.headYaw || 0) * DEG + (isTalk ? 0.11 * Math.sin(tSec * 2.1) : 0) + (isWalk ? 0.05 * sw : 0);
    const headPitch = (pose.headPitch || 0) * DEG + (isTalk ? 0.035 * Math.sin(tSec * 4.2) : 0);
    _e.set(headPitch, headYaw, 0, 'YXZ');
    _q.setFromEuler(_e);
    makePivotMat(_mHead, headPivot[0], headPivot[1], headPivot[2], _q);
    _mHeadW.copy(_mTorso).multiply(_mHead);

    const armLift = isArms ? (0.48 - 0.54 * Math.cos(tSec * 2.2)) : (pose.shoulder || 0) * DEG;
    const elbBend = isArms ? (0.24 + 0.22 * Math.sin(tSec * 2.2)) : (pose.elbow || 0) * DEG;

    for (const s of [-1, 1]) {
      const sideSw = s * sw;
      const shZ = s * armLift;
      const shX = (isWalk ? 0.34 * sideSw : 0) - (isArms ? 0.10 : 0);
      _e.set(shX, 0, shZ, 'YXZ');
      _q.setFromEuler(_e);
      const shPivot = s < 0 ? RIG_META.shoulderL : RIG_META.shoulderR;
      const mSh = s < 0 ? _mShL : _mShR;
      makePivotMat(mSh, shPivot[0], shPivot[1], shPivot[2], _q);
      const mShW = s < 0 ? _mShWL : _mShWR;
      mShW.copy(_mTorso).multiply(mSh);

      const elX = -Math.max(0, elbBend + (isWalk ? 0.18 * (1 - sideSw) : 0));
      _e.set(elX, 0, 0, 'YXZ');
      _q.setFromEuler(_e);
      const elPivot = s < 0 ? RIG_META.elbowL : RIG_META.elbowR;
      const mEl = s < 0 ? _mElL : _mElR;
      makePivotMat(mEl, elPivot[0], elPivot[1], elPivot[2], _q);
      const mElW = s < 0 ? _mElWL : _mElWR;
      mElW.copy(mShW).multiply(mEl);

      // Cadeia Inferior: Quadril -> Joelho -> Tornozelo
      const hipX = isWalk ? -0.32 * sideSw : 0;
      _e.set(hipX, 0, 0, 'YXZ');
      _q.setFromEuler(_e);
      const hPivot = s < 0 ? RIG_META.hipL : RIG_META.hipR;
      const mHip = s < 0 ? _mHipL : _mHipR;
      makePivotMat(mHip, hPivot[0], hPivot[1], hPivot[2], _q);

      const kneeX = isWalk ? (0.08 + 0.56 * Math.max(0, -s * cw) ** 1.7) : 0;
      _e.set(kneeX, 0, 0, 'YXZ');
      _q.setFromEuler(_e);
      const kPivot = s < 0 ? RIG_META.kneeL : RIG_META.kneeR;
      const mKn = s < 0 ? _mKnL : _mKnR;
      makePivotMat(mKn, kPivot[0], kPivot[1], kPivot[2], _q);
      const mKnW = s < 0 ? _mKnWL : _mKnWR;
      mKnW.copy(mHip).multiply(mKn);

      const ankX = isWalk ? -(hipX + kneeX) * 0.78 : 0;
      _e.set(ankX, 0, 0, 'YXZ');
      _q.setFromEuler(_e);
      const aPivot = s < 0 ? RIG_META.ankleL : RIG_META.ankleR;
      const mAnk = s < 0 ? _mAnkL : _mAnkR;
      makePivotMat(mAnk, aPivot[0], aPivot[1], aPivot[2], _q);
      const mAnkW = s < 0 ? _mAnkWL : _mAnkWR;
      mAnkW.copy(mKnW).multiply(mAnk);
    }

    // Dedos das mãos
    const curlAmt = isArms ? (0.45 - 0.42 * Math.cos(tSec * 2.6)) : clamp(pose.fingerCurl ?? 0.08, 0, 1);
    for (const isL of [true, false]) {
      const fList = isL ? handMeta.left.fingers : handMeta.right.fingers;
      const mats = isL ? fMatsL : fMatsR;
      for (let k = 0; k < fList.length && k < 5; k++) {
        const f = fList[k];
        makeAxisPivotMat(mats[k], f.knuckle, f.axis, curlAmt * (k === 0 ? 0.85 : 1.35));
      }
    }

    // Parâmetros faciais vivos
    const mouthOpen = isTalk ? clamp(0.14 + 0.65 * Math.sin(tSec * 6.5) ** 2, 0, 1) : clamp(pose.mouthOpen || 0, 0, 1);
    const smile = clamp(pose.smile || 0, -1, 1);
    const blinkU = ((tSec % 3.8) - 1.2) / 0.085;
    const autoBlink = Math.exp(-(blinkU * blinkU));
    const blinkL = clamp(Math.max(pose.blinkL || 0, autoBlink), 0, 1);
    const blinkR = clamp(Math.max(pose.blinkR || 0, autoBlink), 0, 1);
    const lookX = clamp(pose.lookX || 0, -1, 1);
    const lookY = clamp(pose.lookY || 0, -1, 1);
    const hipBounceY = isWalk ? -22 * (sw * sw) : 0;

    for (const e of entries) {
      const { name, pos, rest, count, isFace, isEye, isFlap, isLash, isHand, isArm, isSideFoot, fixedSide, fIdx, fDist } = e;
      const arr = pos.array;

      for (let i = 0; i < count; i++) {
        const o = 3 * i;
        let x = rest[o];
        let y = rest[o + 1];
        let z = rest[o + 2];

        // 1. Expressões faciais locais antes da rotação de cabeça
        if (isEye) {
          x += lookX * 3.6;
          y += lookY * 2.0;
        } else if (isFlap) {
          const b = name.endsWith('L') ? blinkL : blinkR;
          if (b > 0.002) {
            // Topo da pálpebra ancorado sob a sobrancelha; borda inferior desce à frente do brilho cobrindo 100% do olho!
            const tStretch = smooth(RIG_META.eyeLeft[1] + 15.0, RIG_META.eyeLeft[1] + 2.0, y);
            y -= b * 11.8 * tStretch;
            z += b * 2.4 * tStretch;
          }
        } else if (isLash) {
          const b = name.endsWith('L') ? blinkL : blinkR;
          if (b > 0.002) {
            y -= b * 11.4;
            z += b * 1.9 + Math.sin(b * Math.PI) * 0.8;
          }
        } else if (name === 'labios' || name === 'boca') {
          const dy = y - mouthY;
          const corner = smooth(5, 19.5, Math.abs(x));
          if (name === 'labios') {
            if (dy < 0.0) y -= mouthOpen * 8.6 * (1 - corner);
            else y += mouthOpen * 1.6 * (1 - corner);
            y += smile * 2.8 * corner;
            z -= smile * 1.2 * corner;
          } else {
            // Cavidade oral 3D real em elipse suave dentro da abertura dos lábios
            const openScale = 0.20 + 0.82 * mouthOpen;
            y = mouthY - mouthOpen * 3.2 + dy * openScale;
            z += mouthOpen * 2.6;
          }
        } else if (name === 'pele' && y > 1508 && y < 1564 && z > 60 && Math.abs(x) < 28) {
          if (y < mouthY) {
            // Desce estritamente dentro da largura labial (|x| < 19) -> abertura oval limpa sem rasgar bochechas!
            const wVert = smooth(1508, 1553, y);
            const wHoriz = smooth(21, 9, Math.abs(x));
            y -= mouthOpen * 8.8 * wVert * wHoriz;
            z -= mouthOpen * 1.2 * wVert * wHoriz;
          } else if (y < 1563 && z > 78 && Math.abs(x) < 21) {
            const wUp = smooth(1563, mouthY, y) * smooth(20, 6, Math.abs(x));
            y += mouthOpen * 1.6 * wUp;
          }
        }

        _v.set(x, y, z);

        // 2. Flexão local de dedos nas mãos
        if (isHand && fIdx[i] >= 0) {
          const fMat = (fixedSide < 0 ? fMatsL : fMatsR)[fIdx[i]];
          const wF = fDist[i];
          if (wF > 0.002) {
            _v0.copy(_v).applyMatrix4(fMat);
            _v.lerp(_v0, wF);
          }
        }

        // 3. LBS Hierárquico Contínuo
        const side = fixedSide || (x < 0 ? -1 : 1);
        const isTeeCuff = name === 'camiseta' && y < 992 && Math.abs(x) > 205;

        if (isFace || (name === 'pele' && y > 1485)) {
          const wHead = isFace ? 1 : smooth(1485, 1550, y);
          _v0.copy(_v).applyMatrix4(_mTorso);
          _v1.copy(_v).applyMatrix4(_mHeadW);
          _v.copy(_v0).lerp(_v1, wHead);
        } else if (isHand || isArm || isTeeCuff) {
          const wArm = (isHand || isTeeCuff || y < 1345)
            ? 1
            : clamp(mix(1, smooth(1432, 1358, y), smooth(188, 140, Math.abs(x))), 0.15, 1);
          const wElb = (isHand || isTeeCuff) ? 1 : smooth(1212, 1132, y);
          _v0.copy(_v).applyMatrix4(_mTorso);
          _v1.copy(_v).applyMatrix4(side < 0 ? _mShWL : _mShWR);
          _v2.copy(_v).applyMatrix4(side < 0 ? _mElWL : _mElWR);
          _v1.lerp(_v2, wElb);
          _v.copy(_v0).lerp(_v1, wArm);
        } else if (isSideFoot || ((name === 'pele' || name === 'bermuda' || name === 'chino') && y <= 885)) {
          const wHip = isSideFoot ? 1 : smooth(885, 760, y) * smooth(4, 42, Math.abs(x));
          const wKn = isSideFoot ? 1 : smooth(530, 442, y);
          const wAn = smooth(135, 62, y);
          _v0.copy(_v);
          _v1.copy(_v).applyMatrix4(side < 0 ? _mHipL : _mHipR);
          if (wKn > 0.001) {
            _v2.copy(_v).applyMatrix4(side < 0 ? _mKnWL : _mKnWR);
            if (wAn > 0.001) {
              const ax = _v.x, ay = _v.y, az = _v.z;
              _v.applyMatrix4(side < 0 ? _mAnkWL : _mAnkWR);
              _v2.lerp(_v, wAn);
              _v.set(ax, ay, az);
            }
            _v1.lerp(_v2, wKn);
          }
          _v.copy(_v0).lerp(_v1, wHip);
        } else if (y > 885) {
          const wTorso = smooth(885, 1040, y);
          _v0.copy(_v).applyMatrix4(_mTorso);
          _v.lerp(_v0, wTorso);
        }

        arr[o] = _v.x;
        arr[o + 1] = _v.y + hipBounceY;
        arr[o + 2] = _v.z;
      }

      pos.needsUpdate = true;
    }
  }

  return { applyPose };
}
