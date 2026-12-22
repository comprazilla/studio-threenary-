(module
  ;; Shared linear memory: 256 pages (16 MB initial) up to 1024 pages (64 MB max)
  (memory (export "memory") 256 1024)

  ;; Helper: integer luma = (r*77 + g*150 + b*29) >> 8
  (func $luma_at (param $rgba i32) (param $w i32) (param $x i32) (param $y i32) (result i32)
    (local $p i32)
    (local.set $p (i32.shl (i32.add (i32.mul (local.get $y) (local.get $w)) (local.get $x)) (i32.const 2)))
    (i32.shr_u
      (i32.add
        (i32.add
          (i32.mul (i32.load8_u (i32.add (local.get $rgba) (local.get $p))) (i32.const 77))
          (i32.mul (i32.load8_u (i32.add (local.get $rgba) (i32.add (local.get $p) (i32.const 1)))) (i32.const 150)))
        (i32.mul (i32.load8_u (i32.add (local.get $rgba) (i32.add (local.get $p) (i32.const 2)))) (i32.const 29)))
      (i32.const 8))
  )

  ;; 1. segment_foreground(rgbaPtr, maskPtr, outBboxPtr, w, h, tolSq, vignetteMode) -> fgCount
  (func (export "segment_foreground")
    (param $rgba i32) (param $mask i32) (param $outBbox i32)
    (param $w i32) (param $h i32) (param $tolSq i32) (param $vignetteMode i32)
    (result i32)
    (local $minX i32) (local $minY i32) (local $maxX i32) (local $maxY i32)
    (local $fgCount i32) (local $stripW i32)
    (local $y i32) (local $x i32) (local $dx i32)
    (local $sumR i32) (local $sumG i32) (local $sumB i32) (local $samples i32)
    (local $bgR i32) (local $bgG i32) (local $bgB i32) (local $bgLuma i32)
    (local $pL i32) (local $pR i32) (local $idx i32) (local $p i32)
    (local $r i32) (local $g i32) (local $b i32) (local $a i32)
    (local $dr i32) (local $dg i32) (local $db i32) (local $distSq i32)
    (local $isFg i32) (local $luma i32) (local $maxC i32) (local $minC i32) (local $chroma i32)

    (local.set $minX (local.get $w))
    (local.set $minY (local.get $h))
    (local.set $maxX (i32.const -1))
    (local.set $maxY (i32.const -1))
    (local.set $fgCount (i32.const 0))
    (local.set $stripW
      (select (i32.div_s (local.get $w) (i32.const 24)) (i32.const 4) (i32.gt_s (local.get $w) (i32.const 80))))

    (local.set $y (i32.const 0))
    (block $breakY
      (loop $loopY
        (br_if $breakY (i32.ge_s (local.get $y) (local.get $h)))

        ;; Sample left and right outer strips for row background
        (local.set $sumR (i32.const 0))
        (local.set $sumG (i32.const 0))
        (local.set $sumB (i32.const 0))
        (local.set $samples (i32.const 0))
        (local.set $dx (i32.const 0))
        (block $breakStrip
          (loop $loopStrip
            (br_if $breakStrip (i32.ge_s (local.get $dx) (local.get $stripW)))
            (local.set $pL (i32.add (local.get $rgba) (i32.shl (i32.add (i32.mul (local.get $y) (local.get $w)) (local.get $dx)) (i32.const 2))))
            (local.set $pR (i32.add (local.get $rgba) (i32.shl (i32.add (i32.mul (local.get $y) (local.get $w)) (i32.sub (i32.sub (local.get $w) (i32.const 1)) (local.get $dx))) (i32.const 2))))
            (local.set $sumR (i32.add (local.get $sumR) (i32.add (i32.load8_u (local.get $pL)) (i32.load8_u (local.get $pR)))))
            (local.set $sumG (i32.add (local.get $sumG) (i32.add (i32.load8_u (i32.add (local.get $pL) (i32.const 1))) (i32.load8_u (i32.add (local.get $pR) (i32.const 1))))))
            (local.set $sumB (i32.add (local.get $sumB) (i32.add (i32.load8_u (i32.add (local.get $pL) (i32.const 2))) (i32.load8_u (i32.add (local.get $pR) (i32.const 2))))))
            (local.set $samples (i32.add (local.get $samples) (i32.const 2)))
            (local.set $dx (i32.add (local.get $dx) (i32.const 1)))
            (br $loopStrip)
          )
        )

        (local.set $bgR (i32.div_s (local.get $sumR) (local.get $samples)))
        (local.set $bgG (i32.div_s (local.get $sumG) (local.get $samples)))
        (local.set $bgB (i32.div_s (local.get $sumB) (local.get $samples)))
        (local.set $bgLuma
          (i32.shr_u
            (i32.add
              (i32.add (i32.mul (local.get $bgR) (i32.const 77)) (i32.mul (local.get $bgG) (i32.const 150)))
              (i32.mul (local.get $bgB) (i32.const 29)))
            (i32.const 8)))

        (local.set $x (i32.const 0))
        (block $breakX
          (loop $loopX
            (br_if $breakX (i32.ge_s (local.get $x) (local.get $w)))
            (local.set $idx (i32.add (i32.mul (local.get $y) (local.get $w)) (local.get $x)))
            (local.set $p (i32.add (local.get $rgba) (i32.shl (local.get $idx) (i32.const 2))))
            (local.set $r (i32.load8_u (local.get $p)))
            (local.set $g (i32.load8_u (i32.add (local.get $p) (i32.const 1))))
            (local.set $b (i32.load8_u (i32.add (local.get $p) (i32.const 2))))
            (local.set $a (i32.load8_u (i32.add (local.get $p) (i32.const 3))))

            (local.set $dr (i32.sub (local.get $r) (local.get $bgR)))
            (local.set $dg (i32.sub (local.get $g) (local.get $bgG)))
            (local.set $db (i32.sub (local.get $b) (local.get $bgB)))
            (local.set $distSq
              (i32.add
                (i32.add (i32.mul (local.get $dr) (local.get $dr)) (i32.mul (local.get $dg) (local.get $dg)))
                (i32.mul (local.get $db) (local.get $db))))

            (local.set $isFg
              (i32.and
                (i32.gt_s (local.get $a) (i32.const 24))
                (i32.gt_s (local.get $distSq) (local.get $tolSq))))

            (if (i32.and (local.get $isFg) (local.get $vignetteMode))
              (then
                (local.set $luma
                  (i32.shr_u
                    (i32.add
                      (i32.add (i32.mul (local.get $r) (i32.const 77)) (i32.mul (local.get $g) (i32.const 150)))
                      (i32.mul (local.get $b) (i32.const 29)))
                    (i32.const 8)))
                (local.set $maxC (select (local.get $r) (local.get $g) (i32.gt_s (local.get $r) (local.get $g))))
                (local.set $maxC (select (local.get $maxC) (local.get $b) (i32.gt_s (local.get $maxC) (local.get $b))))
                (local.set $minC (select (local.get $r) (local.get $g) (i32.lt_s (local.get $r) (local.get $g))))
                (local.set $minC (select (local.get $minC) (local.get $b) (i32.lt_s (local.get $minC) (local.get $b))))
                (local.set $chroma (i32.sub (local.get $maxC) (local.get $minC)))
                (if
                  (i32.and
                    (i32.and
                      (i32.ge_s (local.get $b) (i32.sub (local.get $r) (i32.const 2)))
                      (i32.le_s (local.get $chroma) (i32.const 24)))
                    (i32.and
                      (i32.lt_s (local.get $luma) (i32.add (local.get $bgLuma) (i32.const 42)))
                      (i32.and
                        (i32.lt_s (local.get $r) (i32.const 96))
                        (i32.and (i32.lt_s (local.get $g) (i32.const 92)) (i32.lt_s (local.get $b) (i32.const 112))))))
                  (then (local.set $isFg (i32.const 0)))
                )
              )
            )

            (i32.store8 (i32.add (local.get $mask) (local.get $idx)) (local.get $isFg))
            (if (local.get $isFg)
              (then
                (local.set $fgCount (i32.add (local.get $fgCount) (i32.const 1)))
                (if (i32.lt_s (local.get $x) (local.get $minX)) (then (local.set $minX (local.get $x))))
                (if (i32.gt_s (local.get $x) (local.get $maxX)) (then (local.set $maxX (local.get $x))))
                (if (i32.lt_s (local.get $y) (local.get $minY)) (then (local.set $minY (local.get $y))))
                (if (i32.gt_s (local.get $y) (local.get $maxY)) (then (local.set $maxY (local.get $y))))
              )
            )
            (local.set $x (i32.add (local.get $x) (i32.const 1)))
            (br $loopX)
          )
        )

        (local.set $y (i32.add (local.get $y) (i32.const 1)))
        (br $loopY)
      )
    )

    (i32.store (local.get $outBbox) (local.get $minX))
    (i32.store (i32.add (local.get $outBbox) (i32.const 4)) (local.get $minY))
    (i32.store (i32.add (local.get $outBbox) (i32.const 8)) (local.get $maxX))
    (i32.store (i32.add (local.get $outBbox) (i32.const 12)) (local.get $maxY))
    (i32.store (i32.add (local.get $outBbox) (i32.const 16)) (local.get $fgCount))
    (local.get $fgCount)
  )

  ;; 2. extract_dog_edges(rgbaPtr, maskPtr, edgeOutPtr, w, h)
  (func (export "extract_dog_edges")
    (param $rgba i32) (param $mask i32) (param $edgeOut i32) (param $w i32) (param $h i32)
    (local $x i32) (local $y i32) (local $idx i32)
    (local $c i32) (local $l i32) (local $r i32) (local $u i32) (local $d i32)
    (local $ul i32) (local $ur i32) (local $dl i32) (local $dr i32)
    (local $gx i32) (local $gy i32) (local $avg i32) (local $dog i32) (local $val i32)

    (local.set $y (i32.const 1))
    (block $breakY
      (loop $loopY
        (br_if $breakY (i32.ge_s (local.get $y) (i32.sub (local.get $h) (i32.const 1))))
        (local.set $x (i32.const 1))
        (block $breakX
          (loop $loopX
            (br_if $breakX (i32.ge_s (local.get $x) (i32.sub (local.get $w) (i32.const 1))))
            (local.set $idx (i32.add (i32.mul (local.get $y) (local.get $w)) (local.get $x)))
            (if (i32.eqz (i32.load8_u (i32.add (local.get $mask) (local.get $idx))))
              (then
                (i32.store8 (i32.add (local.get $edgeOut) (local.get $idx)) (i32.const 0))
              )
              (else
                (local.set $c  (call $luma_at (local.get $rgba) (local.get $w) (local.get $x) (local.get $y)))
                (local.set $l  (call $luma_at (local.get $rgba) (local.get $w) (i32.sub (local.get $x) (i32.const 1)) (local.get $y)))
                (local.set $r  (call $luma_at (local.get $rgba) (local.get $w) (i32.add (local.get $x) (i32.const 1)) (local.get $y)))
                (local.set $u  (call $luma_at (local.get $rgba) (local.get $w) (local.get $x) (i32.sub (local.get $y) (i32.const 1))))
                (local.set $d  (call $luma_at (local.get $rgba) (local.get $w) (local.get $x) (i32.add (local.get $y) (i32.const 1))))
                (local.set $ul (call $luma_at (local.get $rgba) (local.get $w) (i32.sub (local.get $x) (i32.const 1)) (i32.sub (local.get $y) (i32.const 1))))
                (local.set $ur (call $luma_at (local.get $rgba) (local.get $w) (i32.add (local.get $x) (i32.const 1)) (i32.sub (local.get $y) (i32.const 1))))
                (local.set $dl (call $luma_at (local.get $rgba) (local.get $w) (i32.sub (local.get $x) (i32.const 1)) (i32.add (local.get $y) (i32.const 1))))
                (local.set $dr (call $luma_at (local.get $rgba) (local.get $w) (i32.add (local.get $x) (i32.const 1)) (i32.add (local.get $y) (i32.const 1))))

                (local.set $gx (i32.sub (i32.add (i32.add (local.get $ur) (local.get $dr)) (i32.shl (local.get $r) (i32.const 1)))
                                        (i32.add (i32.add (local.get $ul) (local.get $dl)) (i32.shl (local.get $l) (i32.const 1)))))
                (local.set $gy (i32.sub (i32.add (i32.add (local.get $dl) (local.get $dr)) (i32.shl (local.get $d) (i32.const 1)))
                                        (i32.add (i32.add (local.get $ul) (local.get $ur)) (i32.shl (local.get $u) (i32.const 1)))))
                (if (i32.lt_s (local.get $gx) (i32.const 0)) (then (local.set $gx (i32.sub (i32.const 0) (local.get $gx)))))
                (if (i32.lt_s (local.get $gy) (i32.const 0)) (then (local.set $gy (i32.sub (i32.const 0) (local.get $gy)))))

                (local.set $avg (i32.shr_u (i32.add (i32.add (local.get $l) (local.get $r)) (i32.add (local.get $u) (local.get $d))) (i32.const 2)))
                (local.set $dog
                  (select (i32.mul (i32.sub (local.get $avg) (local.get $c)) (i32.const 3)) (i32.const 0) (i32.gt_s (local.get $avg) (local.get $c))))
                (local.set $val (i32.add (i32.shr_u (i32.add (local.get $gx) (local.get $gy)) (i32.const 2)) (local.get $dog)))
                (if (i32.gt_s (local.get $val) (i32.const 255)) (then (local.set $val (i32.const 255))))
                (i32.store8 (i32.add (local.get $edgeOut) (local.get $idx)) (local.get $val))
              )
            )
            (local.set $x (i32.add (local.get $x) (i32.const 1)))
            (br $loopX)
          )
        )
        (local.set $y (i32.add (local.get $y) (i32.const 1)))
        (br $loopY)
      )
    )
  )

  ;; 3. extract_scan_slices(maskPtr, outSlicesPtr, w, h, minY, maxY, numSlices)
  ;; Writes 9 i32s per slice: [runCount, x0L, x0R, x1L, x1R, x2L, x2R, x3L, x3R]
  (func (export "extract_scan_slices")
    (param $mask i32) (param $outSlices i32)
    (param $w i32) (param $h i32) (param $minY i32) (param $maxY i32) (param $numSlices i32)
    (local $spanY i32) (local $denom i32) (local $s i32) (local $y i32)
    (local $dst i32) (local $runs i32) (local $inRun i32) (local $startX i32)
    (local $x i32) (local $m i32) (local $r i32)

    (local.set $spanY (select (i32.sub (local.get $maxY) (local.get $minY)) (i32.const 1) (i32.gt_s (local.get $maxY) (local.get $minY))))
    (local.set $denom (select (i32.sub (local.get $numSlices) (i32.const 1)) (i32.const 1) (i32.gt_s (local.get $numSlices) (i32.const 1))))

    (local.set $s (i32.const 0))
    (block $breakS
      (loop $loopS
        (br_if $breakS (i32.ge_s (local.get $s) (local.get $numSlices)))
        (local.set $y (i32.add (local.get $minY) (i32.div_s (i32.mul (local.get $s) (local.get $spanY)) (local.get $denom))))
        (if (i32.lt_s (local.get $y) (i32.const 0)) (then (local.set $y (i32.const 0))))
        (if (i32.ge_s (local.get $y) (local.get $h)) (then (local.set $y (i32.sub (local.get $h) (i32.const 1)))))

        (local.set $dst (i32.add (local.get $outSlices) (i32.mul (local.get $s) (i32.const 36))))
        (local.set $runs (i32.const 0))
        (local.set $inRun (i32.const 0))
        (local.set $startX (i32.const 0))
        (local.set $x (i32.const 0))
        (block $breakX
          (loop $loopX
            (br_if $breakX (i32.ge_s (local.get $x) (local.get $w)))
            (local.set $m (i32.load8_u (i32.add (local.get $mask) (i32.add (i32.mul (local.get $y) (local.get $w)) (local.get $x)))))
            (if (i32.and (local.get $m) (i32.eqz (local.get $inRun)))
              (then
                (local.set $inRun (i32.const 1))
                (local.set $startX (local.get $x))
              )
              (else
                (if (i32.and (i32.eqz (local.get $m)) (local.get $inRun))
                  (then
                    (local.set $inRun (i32.const 0))
                    (if (i32.and (i32.ge_s (i32.sub (local.get $x) (local.get $startX)) (i32.const 2)) (i32.lt_s (local.get $runs) (i32.const 4)))
                      (then
                        (i32.store (i32.add (local.get $dst) (i32.shl (i32.add (i32.const 1) (i32.shl (local.get $runs) (i32.const 1))) (i32.const 2))) (local.get $startX))
                        (i32.store (i32.add (local.get $dst) (i32.shl (i32.add (i32.const 2) (i32.shl (local.get $runs) (i32.const 1))) (i32.const 2))) (i32.sub (local.get $x) (i32.const 1)))
                        (local.set $runs (i32.add (local.get $runs) (i32.const 1)))
                      )
                    )
                  )
                )
              )
            )
            (local.set $x (i32.add (local.get $x) (i32.const 1)))
            (br $loopX)
          )
        )
        (if (i32.and (local.get $inRun) (i32.and (i32.ge_s (i32.sub (local.get $w) (local.get $startX)) (i32.const 2)) (i32.lt_s (local.get $runs) (i32.const 4))))
          (then
            (i32.store (i32.add (local.get $dst) (i32.shl (i32.add (i32.const 1) (i32.shl (local.get $runs) (i32.const 1))) (i32.const 2))) (local.get $startX))
            (i32.store (i32.add (local.get $dst) (i32.shl (i32.add (i32.const 2) (i32.shl (local.get $runs) (i32.const 1))) (i32.const 2))) (i32.sub (local.get $w) (i32.const 1)))
            (local.set $runs (i32.add (local.get $runs) (i32.const 1)))
          )
        )
        (i32.store (local.get $dst) (local.get $runs))
        (local.set $r (local.get $runs))
        (block $breakR
          (loop $loopR
            (br_if $breakR (i32.ge_s (local.get $r) (i32.const 4)))
            (i32.store (i32.add (local.get $dst) (i32.shl (i32.add (i32.const 1) (i32.shl (local.get $r) (i32.const 1))) (i32.const 2))) (i32.const -1))
            (i32.store (i32.add (local.get $dst) (i32.shl (i32.add (i32.const 2) (i32.shl (local.get $r) (i32.const 1))) (i32.const 2))) (i32.const -1))
            (local.set $r (i32.add (local.get $r) (i32.const 1)))
            (br $loopR)
          )
        )

        (local.set $s (i32.add (local.get $s) (i32.const 1)))
        (br $loopS)
      )
    )
  )

  ;; 4. delight_zone_rgb(rgbaPtr, maskPtr, outRgb4Ptr, w, h, x0, y0, x1, y1, minLuma)
  (func (export "delight_zone_rgb")
    (param $rgba i32) (param $mask i32) (param $out i32)
    (param $w i32) (param $h i32)
    (param $x0 i32) (param $y0 i32) (param $x1 i32) (param $y1 i32) (param $minLuma i32)
    (local $sumR i32) (local $sumG i32) (local $sumB i32) (local $cnt i32)
    (local $y i32) (local $x i32) (local $idx i32) (local $p i32)
    (local $r i32) (local $g i32) (local $b i32) (local $lum i32)

    (if (i32.lt_s (local.get $x0) (i32.const 0)) (then (local.set $x0 (i32.const 0))))
    (if (i32.lt_s (local.get $y0) (i32.const 0)) (then (local.set $y0 (i32.const 0))))
    (if (i32.ge_s (local.get $x1) (local.get $w)) (then (local.set $x1 (i32.sub (local.get $w) (i32.const 1)))))
    (if (i32.ge_s (local.get $y1) (local.get $h)) (then (local.set $y1 (i32.sub (local.get $h) (i32.const 1)))))

    (local.set $y (local.get $y0))
    (block $breakY
      (loop $loopY
        (br_if $breakY (i32.gt_s (local.get $y) (local.get $y1)))
        (local.set $x (local.get $x0))
        (block $breakX
          (loop $loopX
            (br_if $breakX (i32.gt_s (local.get $x) (local.get $x1)))
            (local.set $idx (i32.add (i32.mul (local.get $y) (local.get $w)) (local.get $x)))
            (if (i32.load8_u (i32.add (local.get $mask) (local.get $idx)))
              (then
                (local.set $p (i32.add (local.get $rgba) (i32.shl (local.get $idx) (i32.const 2))))
                (local.set $r (i32.load8_u (local.get $p)))
                (local.set $g (i32.load8_u (i32.add (local.get $p) (i32.const 1))))
                (local.set $b (i32.load8_u (i32.add (local.get $p) (i32.const 2))))
                (local.set $lum
                  (i32.shr_u
                    (i32.add (i32.add (i32.mul (local.get $r) (i32.const 77)) (i32.mul (local.get $g) (i32.const 150))) (i32.mul (local.get $b) (i32.const 29)))
                    (i32.const 8)))
                (if (i32.ge_s (local.get $lum) (local.get $minLuma))
                  (then
                    (local.set $sumR (i32.add (local.get $sumR) (local.get $r)))
                    (local.set $sumG (i32.add (local.get $sumG) (local.get $g)))
                    (local.set $sumB (i32.add (local.get $sumB) (local.get $b)))
                    (local.set $cnt (i32.add (local.get $cnt) (i32.const 1)))
                  )
                )
              )
            )
            (local.set $x (i32.add (local.get $x) (i32.const 1)))
            (br $loopX)
          )
        )
        (local.set $y (i32.add (local.get $y) (i32.const 1)))
        (br $loopY)
      )
    )

    (if (i32.gt_s (local.get $cnt) (i32.const 0))
      (then
        (i32.store (local.get $out) (i32.div_s (local.get $sumR) (local.get $cnt)))
        (i32.store (i32.add (local.get $out) (i32.const 4)) (i32.div_s (local.get $sumG) (local.get $cnt)))
        (i32.store (i32.add (local.get $out) (i32.const 8)) (i32.div_s (local.get $sumB) (local.get $cnt)))
        (i32.store (i32.add (local.get $out) (i32.const 12)) (local.get $cnt))
      )
      (else
        (i32.store (local.get $out) (i32.const 220))
        (i32.store (i32.add (local.get $out) (i32.const 4)) (i32.const 180))
        (i32.store (i32.add (local.get $out) (i32.const 8)) (i32.const 150))
        (i32.store (i32.add (local.get $out) (i32.const 12)) (i32.const 0))
      )
    )
  )

  ;; 5. fair_rail_pchip(valuesPtr, scratchPtr, n, passes, lambda)
  (func (export "fair_rail_pchip")
    (param $vals i32) (param $scratch i32) (param $n i32) (param $passes i32) (param $lambda f32)
    (local $mu f32) (local $pass i32) (local $i i32) (local $off i32) (local $lap f32)
    (if (i32.lt_s (local.get $n) (i32.const 3)) (then (return)))
    (local.set $mu (f32.mul (f32.neg (local.get $lambda)) (f32.const 1.035)))
    (local.set $pass (i32.const 0))
    (block $breakP
      (loop $loopP
        (br_if $breakP (i32.ge_s (local.get $pass) (local.get $passes)))
        (f32.store (local.get $scratch) (f32.load (local.get $vals)))
        (local.set $off (i32.shl (i32.sub (local.get $n) (i32.const 1)) (i32.const 2)))
        (f32.store (i32.add (local.get $scratch) (local.get $off)) (f32.load (i32.add (local.get $vals) (local.get $off))))
        (local.set $i (i32.const 1))
        (block $breakA
          (loop $loopA
            (br_if $breakA (i32.ge_s (local.get $i) (i32.sub (local.get $n) (i32.const 1))))
            (local.set $off (i32.shl (local.get $i) (i32.const 2)))
            (local.set $lap
              (f32.sub
                (f32.mul (f32.const 0.5)
                  (f32.add
                    (f32.load (i32.add (local.get $vals) (i32.sub (local.get $off) (i32.const 4))))
                    (f32.load (i32.add (local.get $vals) (i32.add (local.get $off) (i32.const 4))))))
                (f32.load (i32.add (local.get $vals) (local.get $off)))))
            (f32.store
              (i32.add (local.get $scratch) (local.get $off))
              (f32.add (f32.load (i32.add (local.get $vals) (local.get $off))) (f32.mul (local.get $lambda) (local.get $lap))))
            (local.set $i (i32.add (local.get $i) (i32.const 1)))
            (br $loopA)
          )
        )
        (f32.store (local.get $vals) (f32.load (local.get $scratch)))
        (local.set $off (i32.shl (i32.sub (local.get $n) (i32.const 1)) (i32.const 2)))
        (f32.store (i32.add (local.get $vals) (local.get $off)) (f32.load (i32.add (local.get $scratch) (local.get $off))))
        (local.set $i (i32.const 1))
        (block $breakB
          (loop $loopB
            (br_if $breakB (i32.ge_s (local.get $i) (i32.sub (local.get $n) (i32.const 1))))
            (local.set $off (i32.shl (local.get $i) (i32.const 2)))
            (local.set $lap
              (f32.sub
                (f32.mul (f32.const 0.5)
                  (f32.add
                    (f32.load (i32.add (local.get $scratch) (i32.sub (local.get $off) (i32.const 4))))
                    (f32.load (i32.add (local.get $scratch) (i32.add (local.get $off) (i32.const 4))))))
                (f32.load (i32.add (local.get $scratch) (local.get $off)))))
            (f32.store
              (i32.add (local.get $vals) (local.get $off))
              (f32.add (f32.load (i32.add (local.get $scratch) (local.get $off))) (f32.mul (local.get $mu) (local.get $lap))))
            (local.set $i (i32.add (local.get $i) (i32.const 1)))
            (br $loopB)
          )
        )
        (local.set $pass (i32.add (local.get $pass) (i32.const 1)))
        (br $loopP)
      )
    )
  )

  ;; 6. compute_mask_iou(maskAPtr, maskBPtr, len) -> IoU * 10000
  (func (export "compute_mask_iou")
    (param $maskA i32) (param $maskB i32) (param $len i32) (result i32)
    (local $i i32) (local $a i32) (local $b i32) (local $inter i32) (local $uni i32)
    (local.set $i (i32.const 0))
    (block $breakI
      (loop $loopI
        (br_if $breakI (i32.ge_s (local.get $i) (local.get $len)))
        (local.set $a (i32.ne (i32.load8_u (i32.add (local.get $maskA) (local.get $i))) (i32.const 0)))
        (local.set $b (i32.ne (i32.load8_u (i32.add (local.get $maskB) (local.get $i))) (i32.const 0)))
        (local.set $inter (i32.add (local.get $inter) (i32.and (local.get $a) (local.get $b))))
        (local.set $uni (i32.add (local.get $uni) (i32.or (local.get $a) (local.get $b))))
        (local.set $i (i32.add (local.get $i) (i32.const 1)))
        (br $loopI)
      )
    )
    (if (result i32) (i32.gt_s (local.get $uni) (i32.const 0))
      (then (i32.div_s (i32.mul (local.get $inter) (i32.const 10000)) (local.get $uni)))
      (else (i32.const 0))
    )
  )
)
