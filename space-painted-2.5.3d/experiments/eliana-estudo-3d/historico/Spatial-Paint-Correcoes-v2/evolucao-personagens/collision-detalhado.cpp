// Triangle surface intersection check. Reads two binary float32 triangle arrays.
// Coordinates are in the same space; uint32 triangle count then xyz xyz xyz.
// Counts overlapping/touching triangle pairs, not containment or swept motion.
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <fstream>
#include <iostream>
#include <limits>
#include <numeric>
#include <vector>
using namespace std;
struct V {double x,y,z; double operator[](int a)const{return a==0?x:a==1?y:z;} V operator-(V b)const{return {x-b.x,y-b.y,z-b.z};} V operator+(V b)const{return {x+b.x,y+b.y,z+b.z};} V operator/(double a)const{return{x/a,y/a,z/a};}};
double dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
V cross(V a,V b){return{a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};}
struct Box {array<double,3> lo{INFINITY,INFINITY,INFINITY},hi{-INFINITY,-INFINITY,-INFINITY};void add(V p){for(int a=0;a<3;a++){lo[a]=min(lo[a],p[a]);hi[a]=max(hi[a],p[a]);}}void add(Box b){for(int a=0;a<3;a++){lo[a]=min(lo[a],b.lo[a]);hi[a]=max(hi[a],b.hi[a]);}}bool over(Box b)const{for(int a=0;a<3;a++)if(lo[a]>b.hi[a]+1e-7||b.lo[a]>hi[a]+1e-7)return false;return true;}};
struct T{array<V,3> p; Box box; V c;};
bool separate(T a,T b,V n){double nn=dot(n,n);if(nn<1e-20)return false; double al=INFINITY,ah=-INFINITY,bl=INFINITY,bh=-INFINITY;for(int j=0;j<3;j++){double x=dot(a.p[j],n),y=dot(b.p[j],n);al=min(al,x);ah=max(ah,x);bl=min(bl,y);bh=max(bh,y);}double e=1e-7*sqrt(nn);return al>bh+e||bl>ah+e;}
bool collide(T a,T b){
 if(!a.box.over(b.box))return false;
 V ae[3],be[3];for(int j=0;j<3;j++){ae[j]=a.p[(j+1)%3]-a.p[j];be[j]=b.p[(j+1)%3]-b.p[j];}
 V an=cross(ae[0],ae[1]),bn=cross(be[0],be[1]);
 if(dot(an,an)<1e-18||dot(bn,bn)<1e-18)return false; // degenerate faces must be audited separately
 if(separate(a,b,an)||separate(a,b,bn))return false;
 for(V x:ae)for(V y:be)if(separate(a,b,cross(x,y)))return false;
 // Coplanar case: in-plane axes perpendicular to edges.
 for(V x:ae)if(separate(a,b,cross(an,x)))return false;
 for(V x:be)if(separate(a,b,cross(bn,x)))return false;
 return true;
}
struct Node{Box box;int l=-1,r=-1,start,end;};
struct Tree{
 vector<T> t;vector<int> ids;vector<Node> n;uint64_t degenerate=0;
 Tree(const char* path){ifstream f(path,ios::binary);uint32_t ct=0;f.read((char*)&ct,4);
 if(!f||ct==0||ct>10000000)throw runtime_error("invalid triangle count");
 t.resize(ct);ids.resize(ct);iota(ids.begin(),ids.end(),0);n.reserve(ct);
 for(auto &a:t){float x[9];if(!f.read((char*)x,36))throw runtime_error("truncated input");for(int j=0;j<3;j++){a.p[j]={x[3*j],x[3*j+1],x[3*j+2]};a.box.add(a.p[j]);}a.c=(a.p[0]+a.p[1]+a.p[2])/3; V nn=cross(a.p[1]-a.p[0],a.p[2]-a.p[0]);if(dot(nn,nn)<1e-18)degenerate++;} build(0,ct);}
 int build(int start,int end){int k=n.size();n.push_back({});Box b;for(int i=start;i<end;i++)b.add(t[ids[i]].box);n[k].box=b;n[k].start=start;n[k].end=end;if(end-start>8){int a=0;for(int i=1;i<3;i++)if(b.hi[i]-b.lo[i]>b.hi[a]-b.lo[a])a=i;int mid=(start+end)/2;nth_element(ids.begin()+start,ids.begin()+mid,ids.begin()+end,[&](int x,int y){return t[x].c[a]<t[y].c[a];});int l=build(start,mid),r=build(mid,end);n[k].l=l;n[k].r=r;}return k;}
};
uint64_t pairs=0;vector<array<int,2>> examples;Box hits;
void compare(const Tree&a,int x,const Tree&b,int y){auto u=a.n[x],v=b.n[y];if(!u.box.over(v.box))return;
 if(u.l<0&&v.l<0){for(int i=u.start;i<u.end;i++)for(int j=v.start;j<v.end;j++){int p=a.ids[i],q=b.ids[j];if(collide(a.t[p],b.t[q])){pairs++;hits.add(b.t[q].c);if(examples.size()<100000)examples.push_back({p,q});}}return;}
 if(u.l>=0&&(v.l<0||u.end-u.start>=v.end-v.start)){compare(a,u.l,b,y);compare(a,u.r,b,y);}else{compare(a,x,b,v.l);compare(a,x,b,v.r);}
}
int main(int argc,char** argv){if(argc!=3)return 2;try{Tree a(argv[1]),b(argv[2]);compare(a,0,b,0);cout<<"{\"triangle_pairs\":"<<pairs<<",\"triangles_a\":"<<a.t.size()<<",\"triangles_b\":"<<b.t.size()<<",\"degenerate_a\":"<<a.degenerate<<",\"degenerate_b\":"<<b.degenerate<<",\"examples\":[";for(size_t i=0;i<examples.size();i++){auto p=examples[i];if(i)cout<<",";auto c=b.t[p[1]].c;cout<<"{\"a\":"<<p[0]<<",\"b\":"<<p[1]<<",\"center_b\":["<<c.x<<","<<c.y<<","<<c.z<<"]}";}cout<<"]";if(pairs){cout<<",\"bounds_b\":[["<<hits.lo[0]<<","<<hits.lo[1]<<","<<hits.lo[2]<<"],["<<hits.hi[0]<<","<<hits.hi[1]<<","<<hits.hi[2]<<"]]";}cout<<"}\n";}catch(exception&e){cerr<<e.what()<<endl;return 2;}}
