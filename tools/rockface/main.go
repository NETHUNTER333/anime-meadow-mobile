// Works out assets/textures/field/rockface.png: the chiselled face of a rock, 2.6 metres of it, which repeats without a seam.
// cd tools/rockface && go run . ../../assets/textures/field/rockface.png
//
// Flakes have been knocked off at three sizes: shallow dishes, each with a tilt of its own, that meet in crests. Red and green are how far the surface leans to the right and up (0.5 level), so that the shader can
// light the facets; blue is what a painter adds: above 0.5 the pale line along a crest, below it the dark of a crack.
package main

import (
	"image"
	"image/color"
	"image/png"
	"math"
	"os"
	"sync"
)

const SIZE, WIDE = 1024, 2.6

func stir(x, y, z int) uint32 {
	n := uint32(int32(x)*374761393) + uint32(int32(y)*668265263) + uint32(z)*2246822519
	n = (n ^ n>>13) * 1274126177
	n = (n ^ n>>16) * 1103515245
	return n ^ n>>15
}
func rnd(x, y, z int) float64 { return float64(stir(x, y, z)) / 4294967296 }
func ss(a, b, v float64) float64 {
	t := math.Max(0, math.Min(1, (v-a)/(b-a)))
	return t * t * (3 - 2*t)
}

// Smooth noise 0 to 1 that repeats after p by q steps.
func noise(u, v float64, p, q, seed int) float64 {
	x, y := u*float64(p), v*float64(q)
	i, j := math.Floor(x), math.Floor(y)
	a, b := x-i, y-j
	a, b = a*a*(3-2*a), b*b*(3-2*b)
	g := func(i, j int) float64 { return rnd(((i%p)+p)%p, ((j%q)+q)%q, seed) }
	k, l := int(i), int(j)
	return (g(k, l)*(1-a)+g(k+1, l)*a)*(1-b) + (g(k, l+1)*(1-a)+g(k+1, l+1)*a)*b
}

// The lowest of the dishes at a place, how far the crest is (in widths of a dish), and which dish it is.
func flakes(u, v float64, p, q, seed int, bowl, tilt float64) (float64, float64, float64) {
	x, y := u*float64(p), v*float64(q)
	i0, j0 := int(math.Floor(x)), int(math.Floor(y))
	a, b, own := 9.0, 9.0, 0.0
	var ax, ay, bx, by float64 // how steep the two lowest are
	for j := j0 - 2; j <= j0+2; j++ {
		for i := i0 - 2; i <= i0+2; i++ {
			k, l := ((i%p)+p)%p, ((j%q)+q)%q
			dx, dy := x-float64(i)-0.1-0.8*rnd(k, l, seed), y-float64(j)-0.1-0.8*rnd(k, l, seed+1)
			d := bowl*(dx*dx+dy*dy) + tilt*(dx*(2*rnd(k, l, seed+2)-1)+dy*(2*rnd(k, l, seed+3)-1)) + 0.10*rnd(k, l, seed+4)
			gx, gy := 2*bowl*dx+tilt*(2*rnd(k, l, seed+2)-1), 2*bowl*dy+tilt*(2*rnd(k, l, seed+3)-1)
			if d < a {
				b, bx, by, a, ax, ay, own = a, ax, ay, d, gx, gy, rnd(k, l, seed+5)
			} else if d < b {
				b, bx, by = d, gx, gy
			}
		}
	}
	return a, (b - a) / math.Max(0.15, math.Hypot(ax-bx, ay-by)), own
}

func main() {
	high, line := make([]float64, SIZE*SIZE), make([]float64, SIZE*SIZE)
	var wait sync.WaitGroup
	for t := 0; t < 4; t++ {
		wait.Add(1)
		go func(t int) {
			defer wait.Done()
			for r := t; r < SIZE; r += 4 {
				for c := 0; c < SIZE; c++ {
					u, v := (float64(c)+0.5)/SIZE, 1-(float64(r)+0.5)/SIZE
					// No crest is quite straight.
					x := u + 0.022*(noise(u, v, 5, 5, 11)-0.5) + 0.007*(noise(u, v, 17, 17, 12)-0.5)
					y := v + 0.022*(noise(u, v, 5, 5, 13)-0.5) + 0.007*(noise(u, v, 17, 17, 14)-0.5)
					h1, e1, _ := flakes(x, y, 4, 6, 20, 0.50, 0.75)
					h2, e2, _ := flakes(x, y, 9, 15, 40, 0.50, 0.75)
					h3, _, _ := flakes(x, y, 19, 34, 60, 0.50, 0.90)
					some, fine := ss(0.34, 0.58, noise(u, v, 7, 8, 15)), ss(0.55, 0.72, noise(u, v, 6, 9, 16))
					grain := 0.6*noise(x, y, 30, 170, 17) + 0.4*noise(x, y, 90, 60, 23)
					k := r*SIZE + c
					high[k] = 0.165*h1 + 0.070*h2*some + 0.026*h3*fine + 0.0022*grain
					// Cracks: where two far larger pieces meet, broken off here and there.
					_, e4, _ := flakes(x+0.02*(noise(u, v, 9, 9, 18)-0.5), y, 3, 2, 80, 0.55, 0.2)
					w := 0.012 * ss(0.65, 0.80, noise(u, v, 6, 6, 19))
					crack := 0.0
					if w > 0.001 {
						crack = ss(w, w*0.25, e4)
					}
					crest := math.Max(ss(0.034, 0.0, e1)*ss(0.52, 0.74, noise(u, v, 11, 11, 21)), 0.75*ss(0.060, 0.0, e2)*some*ss(0.52, 0.76, noise(u, v, 19, 19, 22)))
					line[k] = 0.5 + 0.42*crest*(1-crack) + 0.09*(grain-0.5) - 0.48*crack
					high[k] -= 0.003 * crack
				}
			}
		}(t)
	}
	wait.Wait()
	img, at := image.NewNRGBA(image.Rect(0, 0, SIZE, SIZE)), func(r, c int) float64 { return high[(r&(SIZE-1))*SIZE+(c&(SIZE-1))] }
	for r := 0; r < SIZE; r++ {
		for c := 0; c < SIZE; c++ {
			// Worn, not knife-sharp: the slope over four points.
			const E = 2
			m := WIDE / SIZE * 2 * E
			dx, dy := (at(r, c+E)-at(r, c-E))/m, (at(r-E, c)-at(r+E, c))/m
			b := func(v float64) uint8 { return uint8(math.Max(0, math.Min(255, v*255+0.5))) }
			img.SetNRGBA(c, r, color.NRGBA{b(0.5 + 0.5*dx), b(0.5 + 0.5*dy), b(line[r*SIZE+c]), 255})
		}
	}
	f, err := os.Create(os.Args[1])
	if err != nil {
		panic(err)
	}
	if err := png.Encode(f, img); err != nil {
		panic(err)
	}
	f.Close()
}
