(module
 (memory (export "memory") 1)
 (func (export "strip") (param $bytes i32) (result i32)
   (local $i i32) (local $out i32) (local $c i32)
   (block $end (loop $next
     (br_if $end (i32.ge_u (local.get $i) (local.get $bytes)))
     (local.set $c (i32.load16_u (local.get $i)))
     (if (i32.gt_u (i32.sub (local.get $c) (i32.const 0x7a6)) (i32.const 10))
       (then (i32.store16 (local.get $out) (local.get $c))
             (local.set $out (i32.add (local.get $out) (i32.const 2)))))
     (local.set $i (i32.add (local.get $i) (i32.const 2)))
     (br $next)))
   (local.get $out)))
