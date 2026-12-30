"""Independent Boost reference for the calculator. Run from the repository root."""
import os, pathlib, subprocess, sys, tempfile

cpp = r'''
#include <boost/random.hpp>
#include <iostream>
#include <iomanip>
int main(){
  std::cout << std::setprecision(17);
  for(unsigned seed: {0u,383u,4294967295u}){
    boost::mt19937 a(seed),b(seed);
    boost::uniform_01<boost::mt19937> u(a);
    boost::normal_distribution<> z(0.,1.);
    for(int i=0;i<50000;i++) std::cout << u() << " " << z(b) << "\n";
  }
}
'''
rust = r'''
#[path="CLASSIC"] mod classic;
fn main() {
  for seed in [0u64,383,4294967295] {
    let mut a=classic::LegacyDraws::new(seed,1);
    let mut b=classic::LegacyDraws::new(seed,1);
    for _ in 0..50000 { println!("{} {}",a.unit(),b.standard_normal()); }
  }
}
'''
with tempfile.TemporaryDirectory() as d:
    folder=pathlib.Path(d)
    classic=pathlib.Path('crates/statistics/src/classic.rs').resolve()
    # Keep module resolution identical when compiling the library in isolation.
    (folder/'main.rs').write_text(rust.replace('CLASSIC',str(classic)))
    (folder/'reference.cpp').write_text(cpp)
    inc=os.getenv('BOOST_INCLUDE','/opt/homebrew/include')
    subprocess.run(['c++','-std=c++17','-O2','-I'+inc,'reference.cpp','-o','reference'],cwd=d,check=True)
    compiler=pathlib.Path('.local/rust/bin/rustc')
    subprocess.run([str(compiler.resolve()) if compiler.exists() else 'rustc','--edition=2021','-O','-Adead_code','main.rs'],cwd=d,check=True)
    def read(exe):
        return [tuple(map(float,line.split())) for line in subprocess.check_output(['./'+exe],cwd=d).splitlines()]
    a,b=read('reference'),read('main')
    assert len(a)==len(b)==150000
    assert all(x[0]==y[0] for x,y in zip(a,b))
    err=max(abs(x[1]-y[1]) for x,y in zip(a,b))
    assert err<1e-12,err
    print('PASS',len(a),'per distribution, max absolute normal difference',err,'uniform exact')
    if len(sys.argv)>1:
        import json
        for path in sys.argv[1:]:
            report=json.loads(pathlib.Path(path).read_text())
            for i,(u,z) in enumerate(a[50000:50570]):
                assert u==report['uniform'][i],(path,i)
                assert abs(z-report['normal'][i])<1e-12,(path,i)
            print('PASS',path,570,'UI / tool rows')
