// yarn.c: a tile of stockinette (24 by 30 stitches) laid fibre by fibre, and lit from four sides.  yarn R out.raw [opts]
// the page's: yarn 60 out.raw AB .0 YR .24 AT .46 LEN 1.45 TW 1.1 EB .22 LIN .6 WD .45; then to 20 px a stitch, what is lighter than the mean by 1.4, what is darker by 1.35
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
#include <omp.h>
#define NX 24
#define NY 30
#define RHO 0.8f
static int R,W; typedef struct{float z,nx,ny,tx,ty,tone;signed char id;}Px; static Px*P;
static unsigned hsh(unsigned a,unsigned b,unsigned c){unsigned h=a*0x27d4eb2du^b*0x165667b1u^c*0x9e3779b1u;h^=h>>15;h*=0x85ebca6bu;h^=h>>13;h*=0xc2b2ae35u;h^=h>>16;return h;}
static float rnd(unsigned a,unsigned b,unsigned c){return hsh(a,b,c)/4294967296.f;}
static float ss(float a,float b,float x){float t=(x-a)/(b-a);t=t<0?0:t>1?1:t;return t*t*(3-2*t);}
static float YR=.262f,PR=.52f,TW=1.02f,EB=.2f,LEN=1.62f,AB=.115f,AT=.405f,ZA=.2f,ZB=.17f,ZH=-.1f; static int NF=64,HAIR=26;
static float FR=.0125f,LIN=.35f,NP=3,WD=1;
// a stitch's own place and size: hand knitted
typedef struct{float dx,dy,fat,rot,ph;}St;
static St st(int i,int j){i=((i%12)+12)%12;j=((j%15)+15)%15;St s;float g=2*M_PI;
 float w1=sinf(g*(i/12.f+j/15.f)),w2=sinf(g*(i/12.f-2*j/15.f)+1.3f*w1);
 s.dx=WD*(.03f*w1+.034f*(rnd(i,j,1)-.5f));s.dy=WD*(.03f*w2+.05f*(rnd(i,j,2)-.5f));s.fat=1+WD*(.05f*w1*w2+.09f*(rnd(i,j,3)-.5f));s.rot=WD*.09f*(rnd(i,j,4)-.5f);s.ph=rnd(i,j,5)*g;return s;}
static void leg(int i,int j,int side,float t,float*p,float*rad){
 float c=t<0?0:t>1?1:t,x=AB+(AT-AB)*(LIN*c+(1-LIN)*c*c*(3-2*c)),y=(1+EB-t*LEN),z=ZH+ZB*(1-c)+4*ZA*c*(1-c)+(t<0?t*1.3f:t>1?(1-t)*1.5f:0);
 // the head bends out and round behind the one above
 if(t>1)x+=(t-1)*.5f; if(t<0)x+=t*.25f;
 St a=st(i,j),b=st(i,j-1);float m=ss(.1f,1,t),dx=a.dx+(b.dx-a.dx)*m,dy=a.dy+(b.dy-a.dy)*m;
 p[0]=i+.5f+dx+side*x+a.rot*(t-.5f)*.6f;p[1]=(j+y+dy)*RHO;p[2]=z;*rad=YR*(a.fat)*(.86f+.62f*c*(1-c));}
static inline void splat(float x,float y,float z,float fr,float tx,float ty,float yx,float yy,float tone,int id,float cell){
 float X=x*R,Y=y*R,r=fr*R;int x0=floorf(X-r-.5f),x1=ceilf(X+r+.5f),y0=floorf(Y-r-.5f),y1=ceilf(Y+r+.5f);
 for(int b=y0;b<=y1;b++)for(int a=x0;a<=x1;a++){float dx=(a+.5f-X)/R,dy=(b+.5f-Y)/R,q=fr*fr-dx*dx-dy*dy;if(q<0)continue;float h=z+sqrtf(q);
  Px*p=P+((b%W+W)%W)*W+((a%W+W)%W);if(h<=p->z)continue;p->z=h;
  // the fibre's own roundness, and the yarn's
  p->nx=.55f*yx+.45f*dx/fr*.7f;p->ny=.55f*yy+.45f*dy/fr*.7f;p->tx=tx;p->ty=ty;p->tone=tone;
  // whose row it lies in
  int row=(int)floorf((b+.5f)/R/RHO);p->id=id-row;}}
int main(int c,char**v){R=atoi(v[1]);W=NX*R;for(int k=3;k+1<c;k+=2){float f=atof(v[k+1]);
  if(!strcmp(v[k],"YR"))YR=f;if(!strcmp(v[k],"PR"))PR=f;if(!strcmp(v[k],"TW"))TW=f;if(!strcmp(v[k],"NF"))NF=f;if(!strcmp(v[k],"FR"))FR=f;if(!strcmp(v[k],"AB"))AB=f;if(!strcmp(v[k],"AT"))AT=f;if(!strcmp(v[k],"ZA"))ZA=f;if(!strcmp(v[k],"HAIR"))HAIR=f;if(!strcmp(v[k],"LEN"))LEN=f;if(!strcmp(v[k],"LIN"))LIN=f;if(!strcmp(v[k],"NP"))NP=f;if(!strcmp(v[k],"WD"))WD=f;if(!strcmp(v[k],"EB"))EB=f;if(!strcmp(v[k],"ZB"))ZB=f;}
 P=malloc(sizeof(Px)*W*W);for(int k=0;k<W*W;k++){P[k]=(Px){-.5f,0,0,0,1,.6f,0};}
 // rows in bands of threads that never touch the same px
 #pragma omp parallel for schedule(dynamic)
 for(int band=0;band<6;band++){}
 for(int pass=0;pass<2;pass++){
 #pragma omp parallel for schedule(dynamic,1)
 for(int J=pass;J<15;J+=2)for(int j=J*2;j<J*2+2;j++)for(int i=0;i<NX;i++)for(int s=-1;s<=1;s+=2){St a=st(i,j);
  for(int pl=0;pl<NP;pl++)for(int f=-1;f<NF;f++){unsigned id=((j%15)*12+i%12)*2+(s>0);float u=sqrtf(rnd(id,pl*997+f,11)),an=6.2832f*rnd(id,pl*997+f,12),wob=rnd(id,pl*997+f,13)*6.2832f,tn=.86f+.28f*rnd(id,pl*997+f,14);
   float th=FR*(.7f+.7f*rnd(id,pl*997+f,15)),px=0,py=0,pz=0;int n=1.9f*R*.9f;if(f<0){u=0;tn=.9f;}
   for(int k=0;k<=n;k++){float t=-.16f+1.32f*k/n,p[3],q[3],rad,r2;leg(i,j,s,t,p,&rad);leg(i,j,s,t+.02f,q,&r2);
    float dx=q[0]-p[0],dy=q[1]-p[1],dz=q[2]-p[2],l=sqrtf(dx*dx+dy*dy+dz*dz);dx/=l;dy/=l;dz/=l;
    // frame: a to the side in the cloth's plane, b out of it
    float l2=sqrtf(dx*dx+dy*dy)+1e-6f,ax=dy/l2,ay=-dx/l2,bx=-dx*dz/l2,by=-dy*dz/l2,bz=l2;
    float len=t*LEN*RHO*1.12f,phi=6.2832f*len/TW+a.ph+pl*6.2832f/NP,rp=rad*PR,off=rad-rp;
    float ro=u*rp*(1+.10f*sinf(len*9+wob)),psi=an-6.2832f*len/(TW*.62f)+.35f*sinf(len*6+wob*2);
    float A=cosf(phi)*off+cosf(psi)*ro,B=sinf(phi)*off+sinf(psi)*ro;
    float x=p[0]+ax*A+bx*B,y=p[1]+ay*A+by*B,z=p[2]+bz*B;
    // yarn's own normal at the fibre: half the ply's, half the strand's
    float na=.5f*A/rad+.5f*cosf(psi)*u,nb=0;float yx=ax*na,yy=ay*na;(void)nb;
    float tx=x-px,ty=y-py,tl=sqrtf(tx*tx+ty*ty)+1e-6f;px=x;py=y;pz=z;
    if(f<0)th=rp*.86f;if(k)splat(x,y,z,th,tx/tl,ty/tl,yx,yy,tn,j,0);}}}}
 float*Z=malloc(4*W*W);for(int k=0;k<W*W;k++)Z[k]=P[k].z;
 // out: L from 4 sides, open sky, tone, whose, height
 float*O=malloc(sizeof(float)*W*W*8);
 #define AZ 16
 #pragma omp parallel for schedule(dynamic,8)
 for(int y=0;y<W;y++)for(int x=0;x<W;x++){int k=y*W+x;Px*p=P+k;float hz[AZ],sky=0;
  for(int a=0;a<AZ;a++){float cs=cosf(a*6.2832f/AZ),sn=sinf(a*6.2832f/AZ),m=0;
   for(int q=0;q<13;q++){float d=.018f*powf(1.36f,q);int X=(int)floorf(x+.5f+cs*d*R+W)%W,Y=(int)floorf(y+.5f+sn*d*R+W)%W;float t=(Z[Y*W+X]-p->z-.004f)/d;if(t>m)m=t;}
   hz[a]=m;sky+=1/(1+m*m);}
  sky/=AZ;float nx=p->nx,ny=p->ny,nz=sqrtf(fmaxf(1-nx*nx-ny*ny,.05f));
  for(int l=0;l<4;l++){float az=l*1.5708f,cs=cosf(az),sn=sinf(az),el=.62f,vis=0,ws=0; // 0 right, 1 below, 2 left, 3 above
   for(int a=-2;a<=2;a++){float w=a==0?1:abs(a)==1?.7f:.35f,h=hz[(l*4+a+AZ)%AZ],e=.68f;vis+=w*(1-ss(e*.45f,e*1.7f,h));ws+=w;}vis/=ws;
   float ce=cosf(el),nl=nx*cs*ce+ny*sn*ce+nz*sinf(el),wr=fmaxf((nl+.3f)/1.3f,0);
   // a sheen along the fibre
   float td=p->tx*cs*ce+p->ty*sn*ce,sp=powf(fmaxf(1-td*td,0),12)*fmaxf(nl,0);
   O[k*8+l]=vis*(wr*1.0f+.22f*sp);}
  O[k*8+4]=sky*(.55f+.45f*nz);O[k*8+5]=p->tone;O[k*8+6]=p->id;O[k*8+7]=p->z;}

 float*F=calloc(W*W,4);int NH=HAIR;
 for(int j=0;j<NY;j++)for(int i=0;i<NX;i++)for(int h=0;h<NH;h++){unsigned id=(j%15)*12+i%12;float x=i+rnd(id,h,21),y=(j+rnd(id,h,22))*RHO,an=6.2832f*rnd(id,h,23),ln=.25f+.9f*rnd(id,h,24)*rnd(id,h,25),cu=(rnd(id,h,26)-.5f)*7,w=.0065f+.004f*rnd(id,h,27),br=.35f+.5f*rnd(id,h,28);int n=ln*R*1.2f;
  int lx=-9,ly=-9;for(int k=0;k<n;k++){float t=(float)k/n;an+=cu*ln/n;x+=cosf(an)*ln/n;y+=sinf(an)*ln/n;int X=(int)floorf(x*R),Y=(int)floorf(y*R);if(X==lx&&Y==ly)continue;lx=X;ly=Y;float a=br*w*R*2*sinf(3.1416f*t);float*q=F+((Y%W+W)%W)*W+((X%W+W)%W);*q+=(1-*q)*(a>1?1:a);}}
 #pragma omp parallel for
 for(int k=0;k<W*W;k++){float a=F[k];for(int l=0;l<5;l++){float to=l<4?.95f:1.0f;O[k*8+l]+=(to-O[k*8+l])*a;}}
 FILE*f=fopen(v[2],"wb");fwrite(O,4,(size_t)W*W*8,f);fclose(f);return 0;}
