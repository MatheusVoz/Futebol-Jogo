/* RetroBox: frontend libretro nativo (C) para os consoles pesados (Nintendo 64 e Nintendo DS).
 *
 * Roda núcleos libretro compilados para ARM (mupen64plus-next com recompilador, melonDS com JIT)
 * dentro do app, com OpenGL ES 3 direto na tela — muito mais rápido que o emulador em WebAssembly.
 *
 * Plataformas:
 *   RB_ANDROID  — biblioteca JNI do app (classe com.retrobox.arcade.Retro)
 *   RB_DESKTOP  — mesma lógica, para testes no PC (EGL do ANGLE, superfície pbuffer)
 *
 * Não usa os cabeçalhos do sistema: as poucas funções da libc/libdl/liblog/libandroid são declaradas
 * aqui, e EGL/GLES são carregados com dlopen. Assim compila sem o NDK. */
#include <stdint.h>
#include <stddef.h>
#include <stdbool.h>
#include <stdarg.h>
#include "libretro_min.h"
#include "glmin.h"

/* ---------------- libc / libdl ---------------- */
void *malloc(size_t);
void *calloc(size_t, size_t);
void *realloc(void *, size_t);
void free(void *);
void *memcpy(void *, const void *, size_t);
void *memset(void *, int, size_t);
size_t strlen(const char *);
int strcmp(const char *, const char *);
char *strdup(const char *);
int snprintf(char *, size_t, const char *, ...);
int vsnprintf(char *, size_t, const char *, va_list);
typedef struct RB_FILE RB_FILE;
RB_FILE *fopen(const char *, const char *);
size_t fread(void *, size_t, size_t, RB_FILE *);
int fclose(RB_FILE *);
int fseek(RB_FILE *, long, int);
long ftell(RB_FILE *);
void *dlopen(const char *, int);
void *dlsym(void *, const char *);
char *dlerror(void);
#if defined(RB_ANDROID) && !defined(__LP64__)
#define RB_RTLD_NOW 0          /* bionic 32 bits */
#else
#define RB_RTLD_NOW 2          /* bionic 64 bits e glibc */
#endif

#ifdef RB_ANDROID
int __android_log_print(int prio, const char *tag, const char *fmt, ...);
int __android_log_vprint(int prio, const char *tag, const char *fmt, va_list ap);
#define LOGI(...) __android_log_print(4, "RetroBox", __VA_ARGS__)
#define LOGE(...) __android_log_print(6, "RetroBox", __VA_ARGS__)
#else
int printf(const char *, ...);
int vprintf(const char *, va_list);
char *getenv(const char *);
#define LOGI(...) (printf("[I] " __VA_ARGS__), printf("\n"))
#define LOGE(...) (printf("[E] " __VA_ARGS__), printf("\n"))
#endif

/* ---------------- EGL / GLES (carregados em tempo de execução) ---------------- */
#define DECL(name, ret, args) typedef ret (*PFN_##name) args; static PFN_##name name;
EGL_FUNCS(DECL)
GL_FUNCS(DECL)
#undef DECL
typedef void (*PFN_glGetFloatv)(GLenum, GLfloat *);
typedef void (*PFN_glGetBooleanv)(GLenum, GLboolean *);
static PFN_glGetFloatv glGetFloatv_;
static PFN_glGetBooleanv glGetBooleanv_;
#define GL_COLOR_CLEAR_VALUE 0x0C22

static void *g_egl_lib, *g_gles_lib;

static void *gl_sym(const char *name) {
   void *p = g_gles_lib ? dlsym(g_gles_lib, name) : 0;   /* funções do núcleo do GLES: dlsym primeiro */
   if (!p && eglGetProcAddress) p = eglGetProcAddress(name);
   return p;
}

static int load_gl_libs(void) {
   if (g_egl_lib) return 1;
#ifdef RB_ANDROID
   g_egl_lib = dlopen("libEGL.so", RB_RTLD_NOW);
   g_gles_lib = dlopen("libGLESv3.so", RB_RTLD_NOW);
   if (!g_gles_lib) g_gles_lib = dlopen("libGLESv2.so", RB_RTLD_NOW);
#else
   const char *e = getenv("RB_EGL_LIB"), *g = getenv("RB_GLES_LIB");
   g_egl_lib = dlopen(e ? e : "libEGL.so.1", RB_RTLD_NOW);
   g_gles_lib = dlopen(g ? g : "libGLESv2.so.2", RB_RTLD_NOW);
#endif
   if (!g_egl_lib || !g_gles_lib) { LOGE("sem EGL/GLES: %s", dlerror()); return 0; }
#define LOADE(name, ret, args) name = (PFN_##name)dlsym(g_egl_lib, #name); if (!name) { LOGE("falta %s", #name); return 0; }
   EGL_FUNCS(LOADE)
#undef LOADE
#define LOADG(name, ret, args) name = (PFN_##name)gl_sym(#name); if (!name) { LOGE("falta %s", #name); return 0; }
   GL_FUNCS(LOADG)
#undef LOADG
   glGetFloatv_ = (PFN_glGetFloatv)gl_sym("glGetFloatv");
   glGetBooleanv_ = (PFN_glGetBooleanv)gl_sym("glGetBooleanv");
   return 1;
}

/* ---------------- núcleo libretro ---------------- */
static struct {
   void *lib;
   void (*init)(void);
   void (*deinit)(void);
   unsigned (*api_version)(void);
   void (*get_system_info)(struct retro_system_info *);
   void (*get_system_av_info)(struct retro_system_av_info *);
   void (*set_environment)(retro_environment_t);
   void (*set_video_refresh)(retro_video_refresh_t);
   void (*set_audio_sample)(retro_audio_sample_t);
   void (*set_audio_sample_batch)(retro_audio_sample_batch_t);
   void (*set_input_poll)(retro_input_poll_t);
   void (*set_input_state)(retro_input_state_t);
   void (*set_controller_port_device)(unsigned, unsigned);
   void (*reset)(void);
   void (*run)(void);
   size_t (*serialize_size)(void);
   bool (*serialize)(void *, size_t);
   bool (*unserialize)(const void *, size_t);
   bool (*load_game)(const struct retro_game_info *);
   void (*unload_game)(void);
   void *(*get_memory_data)(unsigned);
   size_t (*get_memory_size)(unsigned);
} C;

static char *g_core_path, *g_sys_dir, *g_save_dir, *g_rom_path;
static void *g_rom_data;
static size_t g_rom_size;
static struct retro_system_av_info g_av;
static enum retro_pixel_format g_fmt = RETRO_PIXEL_FORMAT_0RGB1555;
static struct retro_hw_render_callback g_hw;
static int g_hw_on, g_loaded, g_shutdown, g_ctx_ready;

/* opções: valores definidos pelo app (sobrepõem o padrão) e padrões declarados pelo núcleo */
#define MAX_OPTS 256
static char *opt_key[MAX_OPTS], *opt_val[MAX_OPTS];
static int opt_n;
static char *ovr_key[64], *ovr_val[64];
static int ovr_n;

static void opt_set(const char *k, const char *v) {
   for (int i = 0; i < opt_n; i++) if (!strcmp(opt_key[i], k)) { free(opt_val[i]); opt_val[i] = strdup(v); return; }
   if (opt_n < MAX_OPTS) { opt_key[opt_n] = strdup(k); opt_val[opt_n] = strdup(v); opt_n++; }
}
static const char *ovr_get(const char *k) {
   for (int i = 0; i < ovr_n; i++) if (!strcmp(ovr_key[i], k)) return ovr_val[i];
   return 0;
}

/* ---------------- entrada ---------------- */
static volatile unsigned in_mask;
static volatile int in_an[2][2];
static volatile int in_px, in_py, in_pdown;

static void input_poll_cb(void) { }
static int16_t input_state_cb(unsigned port, unsigned device, unsigned index, unsigned id) {
   if (port != 0) return 0;
   switch (device & RETRO_DEVICE_MASK) {
      case RETRO_DEVICE_JOYPAD:
         if (id == RETRO_DEVICE_ID_JOYPAD_MASK) return (int16_t)(in_mask & 0xffff);
         return id < 16 ? (int16_t)((in_mask >> id) & 1) : 0;
      case RETRO_DEVICE_ANALOG:
         if (index < 2 && id < 2) return (int16_t)in_an[index][id];
         if (index == RETRO_DEVICE_INDEX_ANALOG_BUTTON && id < 16) return ((in_mask >> id) & 1) ? 0x7fff : 0;
         return 0;
      case RETRO_DEVICE_POINTER:
         if (index != 0) return 0;
         if (id == RETRO_DEVICE_ID_POINTER_X) return (int16_t)in_px;
         if (id == RETRO_DEVICE_ID_POINTER_Y) return (int16_t)in_py;
         if (id == RETRO_DEVICE_ID_POINTER_PRESSED) return (int16_t)(in_pdown ? 1 : 0);
         if (id == RETRO_DEVICE_ID_POINTER_COUNT) return (int16_t)(in_pdown ? 1 : 0);
         return 0;
   }
   return 0;
}

/* ---------------- áudio (estéreo, int16) ---------------- */
#define AR_SIZE (1 << 16)
static int16_t ar_buf[AR_SIZE];
static volatile unsigned ar_w, ar_r;
static size_t audio_batch_cb(const int16_t *d, size_t frames) {
   size_t n = frames * 2;
   unsigned w = ar_w;
   for (size_t i = 0; i < n; i++) {
      unsigned nw = (w + 1) & (AR_SIZE - 1);
      if (nw == ar_r) break;            /* cheio: descarta o resto */
      ar_buf[w] = d[i];
      w = nw;
   }
   ar_w = w;
   return frames;
}
static void audio_sample_cb(int16_t l, int16_t r) { int16_t s[2] = { l, r }; audio_batch_cb(s, 1); }

/* ---------------- log do núcleo ---------------- */
static void core_log(enum retro_log_level level, const char *fmt, ...) {
   if (level == RETRO_LOG_DEBUG) return;
   va_list ap;
   va_start(ap, fmt);
#ifdef RB_ANDROID
   __android_log_vprint(level == RETRO_LOG_ERROR ? 6 : level == RETRO_LOG_WARN ? 5 : 4, "RetroBox-core", fmt, ap);
#else
   printf("[core] "); vprintf(fmt, ap);
#endif
   va_end(ap);
}

/* ---------------- EGL e saída de vídeo ---------------- */
static EGLDisplay g_dpy;
static EGLConfig g_cfg;
static EGLContext g_ctx;
static EGLSurface g_pbuf, g_win;
static void *g_native_win;                   /* ANativeWindow* atual */
static void *volatile g_pending_win;         /* pedido de troca de janela (aplicado na thread da emulação) */
static volatile int g_pending_set;
static GLuint g_fbo, g_fbo_tex, g_fbo_rb, g_tex, g_prog;
static GLint g_u_swap;
static unsigned g_fbo_w, g_fbo_h, g_tex_w, g_tex_h, g_fw, g_fh;
static int g_have_frame;
static volatile int g_dst_x, g_dst_y, g_dst_w, g_dst_h;  /* retângulo do jogo na tela (px, origem em cima) */
static uint16_t *g_conv;                      /* conversão 0RGB1555 -> RGB565 */
static size_t g_conv_n;

#ifdef RB_ANDROID
typedef struct ANativeWindow ANativeWindow;
void ANativeWindow_release(ANativeWindow *);
int32_t ANativeWindow_setBuffersGeometry(ANativeWindow *, int32_t, int32_t, int32_t);
#endif

static uintptr_t hw_get_fb(void) { return g_fbo; }
static retro_proc_address_t hw_get_proc(const char *sym) { return (retro_proc_address_t)gl_sym(sym); }

static int egl_init(void) {
   if (g_ctx) return 1;
   if (!load_gl_libs()) return 0;
#ifdef RB_ANDROID
   g_dpy = eglGetDisplay(EGL_DEFAULT_DISPLAY);
#else
   /* testes no PC: Mesa sem janela (plataforma "surfaceless", renderizador llvmpipe) */
   typedef EGLDisplay (*PFN_gpd)(EGLenum, void *, const EGLint *);
   PFN_gpd gpd = (PFN_gpd)eglGetProcAddress("eglGetPlatformDisplayEXT");
   g_dpy = gpd ? gpd(0x31DD /* EGL_PLATFORM_SURFACELESS_MESA */, EGL_DEFAULT_DISPLAY, 0) : eglGetDisplay(EGL_DEFAULT_DISPLAY);
#endif
   EGLint maj = 0, min = 0;
   if (!g_dpy || !eglInitialize(g_dpy, &maj, &min)) { LOGE("eglInitialize falhou %x", eglGetError()); return 0; }
   int want3 = !(g_hw_on && g_hw.context_type == RETRO_HW_CONTEXT_OPENGLES2);
   EGLint attr[] = { EGL_SURFACE_TYPE, EGL_WINDOW_BIT | EGL_PBUFFER_BIT,
                     EGL_RENDERABLE_TYPE, want3 ? EGL_OPENGL_ES3_BIT : EGL_OPENGL_ES2_BIT,
                     EGL_RED_SIZE, 8, EGL_GREEN_SIZE, 8, EGL_BLUE_SIZE, 8, EGL_NONE };
   EGLint n = 0;
#ifndef RB_ANDROID
   attr[1] = EGL_PBUFFER_BIT;
#endif
   if (!eglChooseConfig(g_dpy, attr, &g_cfg, 1, &n) || n < 1) {
      attr[3] = EGL_OPENGL_ES2_BIT; want3 = 0;
      if (!eglChooseConfig(g_dpy, attr, &g_cfg, 1, &n) || n < 1) { LOGE("sem config EGL"); return 0; }
   }
   EGLint ca[] = { EGL_CONTEXT_CLIENT_VERSION, want3 ? 3 : 2, EGL_NONE };
   g_ctx = eglCreateContext(g_dpy, g_cfg, EGL_NO_CONTEXT, ca);
   if (!g_ctx && want3) { ca[1] = 2; g_ctx = eglCreateContext(g_dpy, g_cfg, EGL_NO_CONTEXT, ca); }
   if (!g_ctx) { LOGE("eglCreateContext falhou %x", eglGetError()); return 0; }
   EGLint pb[] = { EGL_WIDTH, 16, EGL_HEIGHT, 16, EGL_NONE };
   g_pbuf = eglCreatePbufferSurface(g_dpy, g_cfg, pb);
   if (!eglMakeCurrent(g_dpy, g_pbuf, g_pbuf, g_ctx)) { LOGE("eglMakeCurrent falhou %x", eglGetError()); return 0; }
   LOGI("EGL %d.%d GL: %s / %s", maj, min, (const char *)glGetString(GL_VERSION), (const char *)glGetString(GL_RENDERER));
   return 1;
}

static void fbo_create(unsigned w, unsigned h) {
   if (g_fbo) { glDeleteFramebuffers(1, &g_fbo); glDeleteTextures(1, &g_fbo_tex); if (g_fbo_rb) glDeleteRenderbuffers(1, &g_fbo_rb); g_fbo = g_fbo_tex = g_fbo_rb = 0; }
   glGenTextures(1, &g_fbo_tex);
   glBindTexture(GL_TEXTURE_2D, g_fbo_tex);
   glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_LINEAR);
   glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_LINEAR);
   glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_S, GL_CLAMP_TO_EDGE);
   glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_T, GL_CLAMP_TO_EDGE);
   glTexImage2D(GL_TEXTURE_2D, 0, GL_RGBA, (GLsizei)w, (GLsizei)h, 0, GL_RGBA, GL_UNSIGNED_BYTE, 0);
   glBindTexture(GL_TEXTURE_2D, 0);
   glGenFramebuffers(1, &g_fbo);
   glBindFramebuffer(GL_FRAMEBUFFER, g_fbo);
   glFramebufferTexture2D(GL_FRAMEBUFFER, GL_COLOR_ATTACHMENT0, GL_TEXTURE_2D, g_fbo_tex, 0);
   if (g_hw.depth || g_hw.stencil) {
      glGenRenderbuffers(1, &g_fbo_rb);
      glBindRenderbuffer(GL_RENDERBUFFER, g_fbo_rb);
      if (g_hw.stencil) {
         glRenderbufferStorage(GL_RENDERBUFFER, GL_DEPTH24_STENCIL8, (GLsizei)w, (GLsizei)h);
         glFramebufferRenderbuffer(GL_FRAMEBUFFER, GL_DEPTH_ATTACHMENT, GL_RENDERBUFFER, g_fbo_rb);
         glFramebufferRenderbuffer(GL_FRAMEBUFFER, GL_STENCIL_ATTACHMENT, GL_RENDERBUFFER, g_fbo_rb);
      } else {
         glRenderbufferStorage(GL_RENDERBUFFER, GL_DEPTH_COMPONENT16, (GLsizei)w, (GLsizei)h);
         glFramebufferRenderbuffer(GL_FRAMEBUFFER, GL_DEPTH_ATTACHMENT, GL_RENDERBUFFER, g_fbo_rb);
      }
      glBindRenderbuffer(GL_RENDERBUFFER, 0);
   }
   GLenum st = glCheckFramebufferStatus(GL_FRAMEBUFFER);
   if (st != GL_FRAMEBUFFER_COMPLETE) LOGE("FBO incompleto %x", st);
   glViewport(0, 0, (GLsizei)w, (GLsizei)h);
   glClearColor(0, 0, 0, 1);
   glClear(GL_COLOR_BUFFER_BIT);
   g_fbo_w = w; g_fbo_h = h;
}

static GLuint compile(GLenum type, const char *src) {
   GLuint s = glCreateShader(type);
   glShaderSource(s, 1, &src, 0);
   glCompileShader(s);
   GLint ok = 0; glGetShaderiv(s, GL_COMPILE_STATUS, &ok);
   if (!ok) LOGE("shader não compilou");
   return s;
}

static void sw_init(void) {
   if (g_prog) return;
   const char *vs = "attribute vec2 aPos; attribute vec2 aTex; varying vec2 vTex;\n"
                    "void main() { gl_Position = vec4(aPos, 0.0, 1.0); vTex = aTex; }\n";
   const char *fs = "precision mediump float; varying vec2 vTex; uniform sampler2D uTex; uniform vec4 uSwap;\n"
                    "void main() { vec4 c = texture2D(uTex, vTex); gl_FragColor = vec4(mix(c.rgb, c.bgr, uSwap.x), 1.0); }\n";
   g_prog = glCreateProgram();
   glAttachShader(g_prog, compile(GL_VERTEX_SHADER, vs));
   glAttachShader(g_prog, compile(GL_FRAGMENT_SHADER, fs));
   glBindAttribLocation(g_prog, 0, "aPos");
   glBindAttribLocation(g_prog, 1, "aTex");
   glLinkProgram(g_prog);
   GLint ok = 0; glGetProgramiv(g_prog, GL_LINK_STATUS, &ok);
   if (!ok) LOGE("programa não ligou");
   g_u_swap = glGetUniformLocation(g_prog, "uSwap");
   glUseProgram(g_prog);
   glUniform1i(glGetUniformLocation(g_prog, "uTex"), 0);
   glUseProgram(0);
   glGenTextures(1, &g_tex);
}

static void sw_upload(const void *data, unsigned w, unsigned h, size_t pitch) {
   glActiveTexture(GL_TEXTURE0);
   glBindTexture(GL_TEXTURE_2D, g_tex);
   if (w > g_tex_w || h > g_tex_h) {
      g_tex_w = w > g_av.geometry.max_width ? w : g_av.geometry.max_width;
      g_tex_h = h > g_av.geometry.max_height ? h : g_av.geometry.max_height;
      glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_LINEAR);
      glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_LINEAR);
      glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_S, GL_CLAMP_TO_EDGE);
      glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_T, GL_CLAMP_TO_EDGE);
      if (g_fmt == RETRO_PIXEL_FORMAT_XRGB8888)
         glTexImage2D(GL_TEXTURE_2D, 0, GL_RGBA, (GLsizei)g_tex_w, (GLsizei)g_tex_h, 0, GL_RGBA, GL_UNSIGNED_BYTE, 0);
      else
         glTexImage2D(GL_TEXTURE_2D, 0, GL_RGB, (GLsizei)g_tex_w, (GLsizei)g_tex_h, 0, GL_RGB, GL_UNSIGNED_SHORT_5_6_5, 0);
   }
   glPixelStorei(GL_UNPACK_ALIGNMENT, 2);
   if (g_fmt == RETRO_PIXEL_FORMAT_XRGB8888) {
      glPixelStorei(GL_UNPACK_ALIGNMENT, 4);
      glPixelStorei(GL_UNPACK_ROW_LENGTH, (GLint)(pitch >> 2));
      glTexSubImage2D(GL_TEXTURE_2D, 0, 0, 0, (GLsizei)w, (GLsizei)h, GL_RGBA, GL_UNSIGNED_BYTE, data);
   } else if (g_fmt == RETRO_PIXEL_FORMAT_RGB565) {
      glPixelStorei(GL_UNPACK_ROW_LENGTH, (GLint)(pitch >> 1));
      glTexSubImage2D(GL_TEXTURE_2D, 0, 0, 0, (GLsizei)w, (GLsizei)h, GL_RGB, GL_UNSIGNED_SHORT_5_6_5, data);
   } else {
      size_t need = (size_t)w * h;
      if (need > g_conv_n) { free(g_conv); g_conv = (uint16_t *)malloc(need * 2); g_conv_n = need; }
      for (unsigned y = 0; y < h; y++) {
         const uint16_t *src = (const uint16_t *)((const uint8_t *)data + y * pitch);
         uint16_t *dst = g_conv + (size_t)y * w;
         for (unsigned x = 0; x < w; x++) { uint16_t p = src[x]; dst[x] = (uint16_t)(((p & 0x7fe0) << 1) | ((p & 0x0200) >> 4) | (p & 0x1f)); }
      }
      glPixelStorei(GL_UNPACK_ROW_LENGTH, 0);
      glTexSubImage2D(GL_TEXTURE_2D, 0, 0, 0, (GLsizei)w, (GLsizei)h, GL_RGB, GL_UNSIGNED_SHORT_5_6_5, g_conv);
   }
   glPixelStorei(GL_UNPACK_ROW_LENGTH, 0);
   glBindTexture(GL_TEXTURE_2D, 0);
}

/* retângulo de destino em coordenadas GL (origem embaixo) */
static void dst_rect(EGLint sw, EGLint sh, int *x, int *y, int *w, int *h) {
   if (g_dst_w > 0 && g_dst_h > 0) {
      *x = g_dst_x; *w = g_dst_w; *h = g_dst_h; *y = sh - (g_dst_y + g_dst_h);
      return;
   }
   float a = g_av.geometry.aspect_ratio > 0 ? g_av.geometry.aspect_ratio : (float)g_fw / (float)(g_fh ? g_fh : 1);
   int ww = sw, hh = (int)(sw / a);
   if (hh > sh) { hh = sh; ww = (int)(sh * a); }
   *x = (sw - ww) / 2; *y = (sh - hh) / 2; *w = ww; *h = hh;
}

#ifndef RB_ANDROID
static uint8_t *g_readback; static int g_rb_w, g_rb_h;
#endif

static void present(void) {
   if (!g_win || !g_have_frame) return;
   EGLint sw = 0, sh = 0;
   eglQuerySurface(g_dpy, g_win, EGL_WIDTH, &sw);
   eglQuerySurface(g_dpy, g_win, EGL_HEIGHT, &sh);
   /* guarda o estado que vamos mexer (o núcleo de N64 não espera que mudem) */
   GLint draw_fb = 0, read_fb = 0, vp[4] = { 0, 0, 0, 0 }, prog = 0, tex = 0, abuf = 0, vao = 0, atex = 0;
   GLboolean sc = glIsEnabled(GL_SCISSOR_TEST), bl = glIsEnabled(GL_BLEND), dt = glIsEnabled(GL_DEPTH_TEST), cf = glIsEnabled(GL_CULL_FACE), st = glIsEnabled(GL_STENCIL_TEST);
   GLboolean cm[4] = { 1, 1, 1, 1 };
   GLfloat cc[4] = { 0, 0, 0, 0 };
   glGetIntegerv(GL_FRAMEBUFFER_BINDING, &draw_fb);
   glGetIntegerv(GL_READ_FRAMEBUFFER_BINDING, &read_fb);
   glGetIntegerv(GL_VIEWPORT, vp);
   if (glGetBooleanv_) glGetBooleanv_(GL_COLOR_WRITEMASK, cm);
   if (glGetFloatv_) glGetFloatv_(GL_COLOR_CLEAR_VALUE, cc);

   glBindFramebuffer(GL_FRAMEBUFFER, 0);
   glDisable(GL_SCISSOR_TEST);
   glColorMask(1, 1, 1, 1);
   glViewport(0, 0, sw, sh);
   glClearColor(0, 0, 0, 1);
   glClear(GL_COLOR_BUFFER_BIT);
   int x, y, w, h;
   dst_rect(sw, sh, &x, &y, &w, &h);
   if (g_hw_on) {
      glBindFramebuffer(GL_READ_FRAMEBUFFER, g_fbo);
      if (g_hw.bottom_left_origin)
         glBlitFramebuffer(0, 0, (GLint)g_fw, (GLint)g_fh, x, y, x + w, y + h, GL_COLOR_BUFFER_BIT, GL_LINEAR);
      else
         glBlitFramebuffer(0, (GLint)g_fh, (GLint)g_fw, 0, x, y, x + w, y + h, GL_COLOR_BUFFER_BIT, GL_LINEAR);
      glBindFramebuffer(GL_READ_FRAMEBUFFER, 0);
   } else {
      glGetIntegerv(GL_CURRENT_PROGRAM, &prog);
      glGetIntegerv(GL_ARRAY_BUFFER_BINDING, &abuf);
      glGetIntegerv(GL_VERTEX_ARRAY_BINDING, &vao);
      glGetIntegerv(GL_ACTIVE_TEXTURE, &atex);
      glActiveTexture(GL_TEXTURE0);
      glGetIntegerv(GL_TEXTURE_BINDING_2D, &tex);
      glDisable(GL_BLEND); glDisable(GL_DEPTH_TEST); glDisable(GL_CULL_FACE); glDisable(GL_STENCIL_TEST);
      glViewport(x, y, w, h);
      glUseProgram(g_prog);
      glUniform4f(g_u_swap, g_fmt == RETRO_PIXEL_FORMAT_XRGB8888 ? 1.0f : 0.0f, 0, 0, 0);
      glBindTexture(GL_TEXTURE_2D, g_tex);
      glBindVertexArray(0);
      glBindBuffer(GL_ARRAY_BUFFER, 0);
      float u = (float)g_fw / (float)g_tex_w, v = (float)g_fh / (float)g_tex_h;
      const GLfloat pos[8] = { -1, -1, 1, -1, -1, 1, 1, 1 };
      const GLfloat tc[8] = { 0, v, u, v, 0, 0, u, 0 };
      glVertexAttribPointer(0, 2, GL_FLOAT, GL_FALSE, 0, pos);
      glVertexAttribPointer(1, 2, GL_FLOAT, GL_FALSE, 0, tc);
      glEnableVertexAttribArray(0);
      glEnableVertexAttribArray(1);
      glDrawArrays(GL_TRIANGLE_STRIP, 0, 4);
      glDisableVertexAttribArray(0);
      glDisableVertexAttribArray(1);
      glBindTexture(GL_TEXTURE_2D, (GLuint)tex);
      glActiveTexture((GLenum)atex);
      glBindBuffer(GL_ARRAY_BUFFER, (GLuint)abuf);
      glBindVertexArray((GLuint)vao);
      glUseProgram((GLuint)prog);
   }
#ifndef RB_ANDROID
   /* testes no PC: copia a imagem da tela para conferir */
   if (g_readback) free(g_readback);
   g_readback = (uint8_t *)malloc((size_t)sw * sh * 4); g_rb_w = sw; g_rb_h = sh;
   glPixelStorei(GL_PACK_ALIGNMENT, 4);
   glReadPixels(0, 0, sw, sh, GL_RGBA, GL_UNSIGNED_BYTE, g_readback);
#endif
   eglSwapBuffers(g_dpy, g_win);
   /* devolve o estado */
   glBindFramebuffer(GL_DRAW_FRAMEBUFFER, (GLuint)draw_fb);
   glBindFramebuffer(GL_READ_FRAMEBUFFER, (GLuint)read_fb);
   glViewport(vp[0], vp[1], vp[2], vp[3]);
   glColorMask(cm[0], cm[1], cm[2], cm[3]);
   glClearColor(cc[0], cc[1], cc[2], cc[3]);
   if (sc) glEnable(GL_SCISSOR_TEST);
   if (bl) glEnable(GL_BLEND);
   if (dt) glEnable(GL_DEPTH_TEST);
   if (cf) glEnable(GL_CULL_FACE);
   if (st) glEnable(GL_STENCIL_TEST);
}

static void video_cb(const void *data, unsigned w, unsigned h, size_t pitch) {
   if (!data) { present(); return; }                  /* quadro repetido */
   if (w == 0 || h == 0) return;
   if (data == RETRO_HW_FRAME_BUFFER_VALID) { g_fw = w; g_fh = h; g_have_frame = 1; present(); return; }
   if (!g_ctx_ready) return;
   sw_upload(data, w, h, pitch);
   g_fw = w; g_fh = h; g_have_frame = 1;
   present();
}

/* trava simples entre a thread da interface (pede a troca) e a da emulação (aplica) */
static volatile int g_win_lock;
static void win_lock(void) { while (__atomic_test_and_set(&g_win_lock, __ATOMIC_ACQUIRE)) { } }
static void win_unlock(void) { __atomic_clear(&g_win_lock, __ATOMIC_RELEASE); }

/* aplica a troca de janela pedida pela thread da interface (Surface criada/destruída) */
static void service_window(void) {
   if (!g_pending_set || !g_ctx) return;
   win_lock();
   void *nw = g_pending_win;
   g_pending_win = 0;
   g_pending_set = 0;
   win_unlock();
   if (g_win) {
      eglMakeCurrent(g_dpy, g_pbuf, g_pbuf, g_ctx);
      eglDestroySurface(g_dpy, g_win);
      g_win = EGL_NO_SURFACE;
   }
#ifdef RB_ANDROID
   if (g_native_win) ANativeWindow_release((ANativeWindow *)g_native_win);
#endif
   g_native_win = nw;
   if (nw) {
#ifdef RB_ANDROID
      EGLint vid = 0;
      eglGetConfigAttrib(g_dpy, g_cfg, EGL_NATIVE_VISUAL_ID, &vid);
      ANativeWindow_setBuffersGeometry((ANativeWindow *)nw, 0, 0, vid);
      g_win = eglCreateWindowSurface(g_dpy, g_cfg, (EGLNativeWindowType)nw, 0);
#else
      EGLint pb[] = { EGL_WIDTH, 640, EGL_HEIGHT, 480, EGL_NONE };
      g_win = eglCreatePbufferSurface(g_dpy, g_cfg, pb);
#endif
      if (!g_win) LOGE("eglCreateWindowSurface falhou %x", eglGetError());
   }
   EGLSurface s = g_win ? g_win : g_pbuf;
   eglMakeCurrent(g_dpy, s, s, g_ctx);
   if (g_win) eglSwapInterval(g_dpy, 0);
   if (g_hw_on && g_fbo) glBindFramebuffer(GL_FRAMEBUFFER, g_fbo);
}

/* ---------------- ambiente (perguntas do núcleo ao app) ---------------- */
static bool env_cb(unsigned cmd, void *data) {
   switch (cmd) {
      case RETRO_ENVIRONMENT_GET_CAN_DUPE: *(bool *)data = true; return true;
      case RETRO_ENVIRONMENT_GET_OVERSCAN: *(bool *)data = false; return true;
      case RETRO_ENVIRONMENT_GET_SYSTEM_DIRECTORY:
      case RETRO_ENVIRONMENT_GET_CORE_ASSETS_DIRECTORY: *(const char **)data = g_sys_dir; return true;
      case RETRO_ENVIRONMENT_GET_SAVE_DIRECTORY: *(const char **)data = g_save_dir; return true;
      case RETRO_ENVIRONMENT_GET_LIBRETRO_PATH: *(const char **)data = g_core_path; return true;
      case RETRO_ENVIRONMENT_GET_USERNAME: *(const char **)data = "RetroBox"; return true;
      case RETRO_ENVIRONMENT_GET_LANGUAGE: *(unsigned *)data = 0; return true;
      case RETRO_ENVIRONMENT_SET_PIXEL_FORMAT: {
         enum retro_pixel_format f = *(const enum retro_pixel_format *)data;
         if (f > RETRO_PIXEL_FORMAT_RGB565) return false;
         g_fmt = f; return true;
      }
      case RETRO_ENVIRONMENT_SET_HW_RENDER: {
         struct retro_hw_render_callback *cb = (struct retro_hw_render_callback *)data;
         if (cb->context_type != RETRO_HW_CONTEXT_OPENGLES2 && cb->context_type != RETRO_HW_CONTEXT_OPENGLES3 &&
             cb->context_type != RETRO_HW_CONTEXT_OPENGLES_VERSION) { LOGE("contexto de vídeo não suportado: %d", cb->context_type); return false; }
         cb->get_current_framebuffer = hw_get_fb;
         cb->get_proc_address = hw_get_proc;
         g_hw = *cb;
         g_hw_on = 1;
         LOGI("núcleo usa a GPU (GLES tipo %d, %u.%u, profundidade %d, stencil %d)", cb->context_type, cb->version_major, cb->version_minor, cb->depth, cb->stencil);
         return true;
      }
      case RETRO_ENVIRONMENT_GET_PREFERRED_HW_RENDER: *(unsigned *)data = RETRO_HW_CONTEXT_OPENGLES3; return true;
      case RETRO_ENVIRONMENT_GET_VARIABLE: {
         struct retro_variable *v = (struct retro_variable *)data;
         v->value = 0;
         if (!v->key) return false;
         const char *o = ovr_get(v->key);
         if (o) { v->value = o; return true; }
         for (int i = 0; i < opt_n; i++) if (!strcmp(opt_key[i], v->key)) { v->value = opt_val[i]; return true; }
         return false;
      }
      case RETRO_ENVIRONMENT_SET_VARIABLES: {
         /* formato antigo: "Descrição; padrão|outro|..." — o primeiro valor é o padrão */
         const struct retro_variable *v = (const struct retro_variable *)data;
         for (; v && v->key; v++) {
            const char *s = v->value ? v->value : "";
            const char *semi = s; while (*semi && *semi != ';') semi++;
            const char *p = *semi ? semi + 1 : s; while (*p == ' ') p++;
            char buf[256]; size_t n = 0;
            while (p[n] && p[n] != '|' && n < sizeof(buf) - 1) { buf[n] = p[n]; n++; }
            buf[n] = 0;
            opt_set(v->key, buf);
         }
         return true;
      }
      case RETRO_ENVIRONMENT_GET_VARIABLE_UPDATE: *(bool *)data = false; return true;
      case RETRO_ENVIRONMENT_GET_CORE_OPTIONS_VERSION: return false;   /* usa SET_VARIABLES */
      case RETRO_ENVIRONMENT_GET_LOG_INTERFACE: ((struct retro_log_callback *)data)->log = core_log; return true;
      case RETRO_ENVIRONMENT_SET_SYSTEM_AV_INFO: {
         g_av = *(const struct retro_system_av_info *)data;
         if (g_hw_on && g_ctx_ready && (g_av.geometry.max_width > g_fbo_w || g_av.geometry.max_height > g_fbo_h))
            fbo_create(g_av.geometry.max_width, g_av.geometry.max_height);
         return true;
      }
      case RETRO_ENVIRONMENT_SET_GEOMETRY: {
         const struct retro_game_geometry *g = (const struct retro_game_geometry *)data;
         g_av.geometry.base_width = g->base_width; g_av.geometry.base_height = g->base_height;
         g_av.geometry.aspect_ratio = g->aspect_ratio;
         return true;
      }
      case RETRO_ENVIRONMENT_GET_INPUT_BITMASKS: return true;
      case RETRO_ENVIRONMENT_GET_INPUT_DEVICE_CAPABILITIES:
         *(uint64_t *)data = (1u << RETRO_DEVICE_JOYPAD) | (1u << RETRO_DEVICE_ANALOG) | (1u << RETRO_DEVICE_POINTER); return true;
      case RETRO_ENVIRONMENT_GET_AUDIO_VIDEO_ENABLE: if (data) *(int *)data = 3; return true;
      case RETRO_ENVIRONMENT_GET_FASTFORWARDING: if (data) *(bool *)data = false; return true;
      case RETRO_ENVIRONMENT_GET_TARGET_REFRESH_RATE: if (data) *(float *)data = 60.0f; return true;
      case RETRO_ENVIRONMENT_GET_INPUT_MAX_USERS: *(unsigned *)data = 1; return true;
      case RETRO_ENVIRONMENT_GET_MESSAGE_INTERFACE_VERSION: *(unsigned *)data = 0; return true;
      case RETRO_ENVIRONMENT_SET_MESSAGE: { const struct retro_message *m = (const struct retro_message *)data; if (m && m->msg) LOGI("núcleo: %s", m->msg); return true; }
      case RETRO_ENVIRONMENT_SET_ROTATION: return *(const unsigned *)data == 0;
      case RETRO_ENVIRONMENT_SHUTDOWN: g_shutdown = 1; return true;
      case RETRO_ENVIRONMENT_SET_PERFORMANCE_LEVEL:
      case RETRO_ENVIRONMENT_SET_INPUT_DESCRIPTORS:
      case RETRO_ENVIRONMENT_SET_CONTROLLER_INFO:
      case RETRO_ENVIRONMENT_SET_SUPPORT_NO_GAME:
         return true;
   }
   return false;
}

/* ---------------- API usada pela camada Java (ou pelo teste no PC) ---------------- */
#define SYM(field, name) do { *(void **)&C.field = dlsym(C.lib, name); if (!C.field) { snprintf(err, errn, "o núcleo não tem %s", name); return 0; } } while (0)

/* opts: lista chave, valor, chave, valor... */
int rf_load(const char *core, const char *rom_path, const void *rom, size_t rom_size,
            const char *sys_dir, const char *save_dir, const char *const *opts, int nopts, char *err, int errn) {
   err[0] = 0;
   if (g_loaded) { snprintf(err, errn, "já existe um jogo carregado"); return 0; }
   C.lib = dlopen(core, RB_RTLD_NOW);
   if (!C.lib) { snprintf(err, errn, "não abriu o núcleo: %s", dlerror()); return 0; }
   SYM(init, "retro_init"); SYM(deinit, "retro_deinit"); SYM(api_version, "retro_api_version");
   SYM(get_system_info, "retro_get_system_info"); SYM(get_system_av_info, "retro_get_system_av_info");
   SYM(set_environment, "retro_set_environment"); SYM(set_video_refresh, "retro_set_video_refresh");
   SYM(set_audio_sample, "retro_set_audio_sample"); SYM(set_audio_sample_batch, "retro_set_audio_sample_batch");
   SYM(set_input_poll, "retro_set_input_poll"); SYM(set_input_state, "retro_set_input_state");
   SYM(set_controller_port_device, "retro_set_controller_port_device");
   SYM(reset, "retro_reset"); SYM(run, "retro_run");
   SYM(serialize_size, "retro_serialize_size"); SYM(serialize, "retro_serialize"); SYM(unserialize, "retro_unserialize");
   SYM(load_game, "retro_load_game"); SYM(unload_game, "retro_unload_game");
   SYM(get_memory_data, "retro_get_memory_data"); SYM(get_memory_size, "retro_get_memory_size");
   if (C.api_version() != RETRO_API_VERSION) { snprintf(err, errn, "versão da API libretro diferente"); return 0; }

   g_core_path = strdup(core); g_sys_dir = strdup(sys_dir); g_save_dir = strdup(save_dir); g_rom_path = strdup(rom_path);
   for (int i = 0; i + 1 < nopts && ovr_n < 64; i += 2) { ovr_key[ovr_n] = strdup(opts[i]); ovr_val[ovr_n] = strdup(opts[i + 1]); ovr_n++; }

   C.set_environment(env_cb);
   C.init();
   C.set_video_refresh(video_cb);
   C.set_audio_sample(audio_sample_cb);
   C.set_audio_sample_batch(audio_batch_cb);
   C.set_input_poll(input_poll_cb);
   C.set_input_state(input_state_cb);

   struct retro_system_info si; memset(&si, 0, sizeof si);
   C.get_system_info(&si);
   LOGI("núcleo %s %s (caminho completo: %d)", si.library_name ? si.library_name : "?", si.library_version ? si.library_version : "", si.need_fullpath);
   struct retro_game_info gi; memset(&gi, 0, sizeof gi);
   gi.path = g_rom_path;
   if (!si.need_fullpath && !rom && rom_path && rom_path[0]) {
      /* jogo grande importado: o app mandou só o caminho, mas este núcleo quer o conteúdo na memória */
      RB_FILE *f = fopen(rom_path, "rb");
      if (!f) { snprintf(err, errn, "não abriu o arquivo do jogo"); return 0; }
      fseek(f, 0, 2); long n = ftell(f); fseek(f, 0, 0);
      g_rom_data = n > 0 ? malloc((size_t)n) : 0;
      if (!g_rom_data) { fclose(f); snprintf(err, errn, "sem memória para o jogo"); return 0; }
      g_rom_size = fread(g_rom_data, 1, (size_t)n, f);
      fclose(f);
      gi.data = g_rom_data; gi.size = g_rom_size;
   } else if (!si.need_fullpath && rom && rom_size) {
      g_rom_data = malloc(rom_size);
      if (!g_rom_data) { snprintf(err, errn, "sem memória para o jogo"); return 0; }
      memcpy(g_rom_data, rom, rom_size);
      g_rom_size = rom_size;
      gi.data = g_rom_data; gi.size = g_rom_size;
   }
   if (!C.load_game(&gi)) { snprintf(err, errn, "o núcleo não conseguiu abrir o jogo"); return 0; }
   memset(&g_av, 0, sizeof g_av);
   C.get_system_av_info(&g_av);
   C.set_controller_port_device(0, RETRO_DEVICE_JOYPAD);
   LOGI("vídeo %ux%u (máx %ux%u) %.3f fps, áudio %.0f Hz", g_av.geometry.base_width, g_av.geometry.base_height,
        g_av.geometry.max_width, g_av.geometry.max_height, g_av.timing.fps, g_av.timing.sample_rate);

   if (!egl_init()) { snprintf(err, errn, "este celular não liberou OpenGL ES 3 para o emulador"); return 0; }
   if (g_hw_on) {
      unsigned mw = g_av.geometry.max_width ? g_av.geometry.max_width : 640, mh = g_av.geometry.max_height ? g_av.geometry.max_height : 480;
      fbo_create(mw, mh);
      g_ctx_ready = 1;
      if (g_hw.context_reset) g_hw.context_reset();
      glBindFramebuffer(GL_FRAMEBUFFER, g_fbo);
   } else {
      sw_init();
      g_ctx_ready = 1;
   }
   g_loaded = 1;
   return 1;
}

void rf_info(int *o) {
   o[0] = (int)g_av.geometry.base_width; o[1] = (int)g_av.geometry.base_height;
   o[2] = (int)g_av.geometry.max_width; o[3] = (int)g_av.geometry.max_height;
   o[4] = (int)(g_av.geometry.aspect_ratio * 10000.0f);
   o[5] = (int)(g_av.timing.fps * 1000.0);
   o[6] = (int)g_av.timing.sample_rate;
   o[7] = g_hw_on;
   o[8] = (int)g_fw; o[9] = (int)g_fh;
}

/* janela nova (ou 0 para soltar); aplicada na próxima chamada de rf_service/rf_run */
void rf_set_window(void *native_window) {
   win_lock();
#ifdef RB_ANDROID
   /* um pedido anterior que ainda não foi aplicado é descartado */
   if (g_pending_set && g_pending_win) ANativeWindow_release((ANativeWindow *)g_pending_win);
#endif
   g_pending_win = native_window;
   g_pending_set = 1;
   win_unlock();
}
int rf_window_pending(void) { return g_pending_set; }
void rf_service(void) { service_window(); }
void rf_viewport(int x, int y, int w, int h) { g_dst_x = x; g_dst_y = y; g_dst_w = w; g_dst_h = h; }

int rf_run(void) {
   if (!g_loaded) return -1;
   service_window();
   if (g_hw_on && g_fbo) glBindFramebuffer(GL_FRAMEBUFFER, g_fbo);
   C.run();
   return g_shutdown ? 1 : 0;
}

int rf_audio(int16_t *out, int max) {
   int n = 0;
   unsigned r = ar_r, w = ar_w;
   while (n < max && r != w) { out[n++] = ar_buf[r]; r = (r + 1) & (AR_SIZE - 1); }
   ar_r = r;
   return n;
}
void rf_audio_clear(void) { ar_r = ar_w; }

void rf_input(unsigned mask, int lx, int ly, int rx, int ry) {
   in_mask = mask; in_an[0][0] = lx; in_an[0][1] = ly; in_an[1][0] = rx; in_an[1][1] = ry;
}
void rf_pointer(int x, int y, int down) { in_px = x; in_py = y; in_pdown = down; }

size_t rf_state_size(void) { return g_loaded ? C.serialize_size() : 0; }
int rf_save_state(void *buf, size_t n) { return g_loaded && C.serialize(buf, n); }
int rf_load_state(const void *buf, size_t n) { return g_loaded && C.unserialize(buf, n); }
void rf_reset(void) { if (g_loaded) C.reset(); }
void *rf_sram(size_t *n) {
   if (!g_loaded) { *n = 0; return 0; }
   *n = C.get_memory_size(RETRO_MEMORY_SAVE_RAM);
   return *n ? C.get_memory_data(RETRO_MEMORY_SAVE_RAM) : 0;
}

void rf_unload(void) {
   if (!g_loaded) return;
   g_loaded = 0;
   if (g_ctx) eglMakeCurrent(g_dpy, g_pbuf, g_pbuf, g_ctx);
   C.unload_game();
   if (g_hw_on && g_hw.context_destroy) g_hw.context_destroy();
   C.deinit();
   if (g_dpy) {
      eglMakeCurrent(g_dpy, EGL_NO_SURFACE, EGL_NO_SURFACE, EGL_NO_CONTEXT);
      if (g_win) eglDestroySurface(g_dpy, g_win);
      if (g_pbuf) eglDestroySurface(g_dpy, g_pbuf);
      if (g_ctx) eglDestroyContext(g_dpy, g_ctx);
      g_win = g_pbuf = EGL_NO_SURFACE; g_ctx = EGL_NO_CONTEXT;
   }
#ifdef RB_ANDROID
   if (g_native_win) ANativeWindow_release((ANativeWindow *)g_native_win);
#endif
   g_native_win = 0;
   free(g_rom_data); g_rom_data = 0;
}

#ifndef RB_ANDROID
const uint8_t *rf_readback(int *w, int *h) { *w = g_rb_w; *h = g_rb_h; return g_readback; }
#endif

/* Foto do quadro atual (RGBA, de cima para baixo) para miniaturas e capas. Rodar na thread da emulação.
 * Devolve um buffer malloc (o chamador libera) ou 0. */
uint8_t *rf_snapshot(int *ow, int *oh) {
   if (!g_loaded || !g_ctx || !g_have_frame || !g_fw || !g_fh) return 0;
   int w = (int)g_fw, h = (int)g_fh;
   uint8_t *px = (uint8_t *)malloc((size_t)w * h * 4);
   if (!px) return 0;
   GLint read_fb = 0, draw_fb = 0;
   glGetIntegerv(GL_READ_FRAMEBUFFER_BINDING, &read_fb);
   glGetIntegerv(GL_FRAMEBUFFER_BINDING, &draw_fb);
   GLuint tmp = 0;
   int bottom_up;
   if (g_hw_on) {
      glBindFramebuffer(GL_READ_FRAMEBUFFER, g_fbo);
      bottom_up = g_hw.bottom_left_origin;
   } else {
      /* quadro de software: a textura vira cor de um FBO temporário só para ler */
      glGenFramebuffers(1, &tmp);
      glBindFramebuffer(GL_READ_FRAMEBUFFER, tmp);
      glFramebufferTexture2D(GL_READ_FRAMEBUFFER, GL_COLOR_ATTACHMENT0, GL_TEXTURE_2D, g_tex, 0);
      bottom_up = 0;
   }
   glPixelStorei(GL_PACK_ALIGNMENT, 4);
   glReadPixels(0, 0, w, h, GL_RGBA, GL_UNSIGNED_BYTE, px);
   if (tmp) { glBindFramebuffer(GL_READ_FRAMEBUFFER, 0); glDeleteFramebuffers(1, &tmp); }
   glBindFramebuffer(GL_READ_FRAMEBUFFER, (GLuint)read_fb);
   glBindFramebuffer(GL_DRAW_FRAMEBUFFER, (GLuint)draw_fb);
   /* XRGB8888 foi enviado como bytes B,G,R,X: troca R e B */
   int swap = !g_hw_on && g_fmt == RETRO_PIXEL_FORMAT_XRGB8888;
   size_t row = (size_t)w * 4;
   uint8_t *tmpRow = bottom_up ? (uint8_t *)malloc(row) : 0;
   if (bottom_up && tmpRow) {
      for (int y = 0; y < h / 2; y++) {
         uint8_t *a = px + (size_t)y * row, *b = px + (size_t)(h - 1 - y) * row;
         memcpy(tmpRow, a, row); memcpy(a, b, row); memcpy(b, tmpRow, row);
      }
   }
   free(tmpRow);
   for (size_t i = 0; i < (size_t)w * h; i++) {
      uint8_t *q = px + i * 4;
      if (swap) { uint8_t t = q[0]; q[0] = q[2]; q[2] = t; }
      q[3] = 255;
   }
   *ow = w; *oh = h;
   return px;
}

/* ---------------- JNI (Android) ---------------- */
#ifdef RB_ANDROID
#include <jni.h>
ANativeWindow *ANativeWindow_fromSurface(JNIEnv *, jobject);

#define JF(name) Java_com_retrobox_arcade_Retro_##name

JNIEXPORT jstring JNICALL JF(load)(JNIEnv *env, jclass cls, jstring jcore, jstring jpath, jbyteArray jrom, jstring jsys, jstring jsave, jobjectArray jopts) {
   const char *core = (*env)->GetStringUTFChars(env, jcore, 0);
   const char *path = (*env)->GetStringUTFChars(env, jpath, 0);
   const char *sys = (*env)->GetStringUTFChars(env, jsys, 0);
   const char *save = (*env)->GetStringUTFChars(env, jsave, 0);
   int nopts = jopts ? (*env)->GetArrayLength(env, jopts) : 0;
   const char **opts = (const char **)calloc((size_t)(nopts + 1), sizeof(char *));
   jstring *js = (jstring *)calloc((size_t)(nopts + 1), sizeof(jstring));
   for (int i = 0; i < nopts; i++) {
      js[i] = (jstring)(*env)->GetObjectArrayElement(env, jopts, i);
      opts[i] = js[i] ? (*env)->GetStringUTFChars(env, js[i], 0) : "";
   }
   jbyte *rom = 0; jsize rn = 0;
   if (jrom) { rn = (*env)->GetArrayLength(env, jrom); rom = (*env)->GetByteArrayElements(env, jrom, 0); }
   char err[512];
   int ok = rf_load(core, path, rom, (size_t)rn, sys, save, opts, nopts, err, sizeof err);
   if (rom) (*env)->ReleaseByteArrayElements(env, jrom, rom, 2 /* JNI_ABORT */);
   for (int i = 0; i < nopts; i++) if (js[i]) { (*env)->ReleaseStringUTFChars(env, js[i], opts[i]); (*env)->DeleteLocalRef(env, js[i]); }
   free(opts); free(js);
   (*env)->ReleaseStringUTFChars(env, jcore, core);
   (*env)->ReleaseStringUTFChars(env, jpath, path);
   (*env)->ReleaseStringUTFChars(env, jsys, sys);
   (*env)->ReleaseStringUTFChars(env, jsave, save);
   return (*env)->NewStringUTF(env, ok ? "" : (err[0] ? err : "erro"));
}

JNIEXPORT jintArray JNICALL JF(info)(JNIEnv *env, jclass cls) {
   int o[10]; rf_info(o);
   jintArray a = (*env)->NewIntArray(env, 10);
   (*env)->SetIntArrayRegion(env, a, 0, 10, (const jint *)o);
   return a;
}

JNIEXPORT void JNICALL JF(setSurface)(JNIEnv *env, jclass cls, jobject surface) {
   rf_set_window(surface ? (void *)ANativeWindow_fromSurface(env, surface) : 0);
}
JNIEXPORT jboolean JNICALL JF(surfacePending)(JNIEnv *env, jclass cls) { return (jboolean)rf_window_pending(); }
JNIEXPORT void JNICALL JF(service)(JNIEnv *env, jclass cls) { rf_service(); }
JNIEXPORT void JNICALL JF(viewport)(JNIEnv *env, jclass cls, jint x, jint y, jint w, jint h) { rf_viewport(x, y, w, h); }
JNIEXPORT jint JNICALL JF(run)(JNIEnv *env, jclass cls) { return rf_run(); }

JNIEXPORT jint JNICALL JF(audio)(JNIEnv *env, jclass cls, jshortArray out) {
   static int16_t tmp[8192];
   jsize max = (*env)->GetArrayLength(env, out);
   if (max > 8192) max = 8192;
   int n = rf_audio(tmp, max & ~1);
   if (n > 0) (*env)->SetShortArrayRegion(env, out, 0, n, (const jshort *)tmp);
   return n;
}
JNIEXPORT void JNICALL JF(audioClear)(JNIEnv *env, jclass cls) { rf_audio_clear(); }
JNIEXPORT void JNICALL JF(input)(JNIEnv *env, jclass cls, jint mask, jint lx, jint ly, jint rx, jint ry) { rf_input((unsigned)mask, lx, ly, rx, ry); }
JNIEXPORT void JNICALL JF(pointer)(JNIEnv *env, jclass cls, jint x, jint y, jboolean down) { rf_pointer(x, y, down); }

JNIEXPORT jbyteArray JNICALL JF(saveState)(JNIEnv *env, jclass cls) {
   size_t n = rf_state_size();
   if (!n) return 0;
   void *buf = malloc(n);
   if (!buf) return 0;
   jbyteArray a = 0;
   if (rf_save_state(buf, n)) { a = (*env)->NewByteArray(env, (jsize)n); if (a) (*env)->SetByteArrayRegion(env, a, 0, (jsize)n, (const jbyte *)buf); }
   free(buf);
   return a;
}
JNIEXPORT jboolean JNICALL JF(loadState)(JNIEnv *env, jclass cls, jbyteArray data) {
   jsize n = (*env)->GetArrayLength(env, data);
   jbyte *b = (*env)->GetByteArrayElements(env, data, 0);
   int ok = rf_load_state(b, (size_t)n);
   (*env)->ReleaseByteArrayElements(env, data, b, 2);
   return (jboolean)ok;
}
JNIEXPORT void JNICALL JF(reset)(JNIEnv *env, jclass cls) { rf_reset(); }
JNIEXPORT jbyteArray JNICALL JF(sram)(JNIEnv *env, jclass cls) {
   size_t n; void *p = rf_sram(&n);
   if (!p || !n) return 0;
   jbyteArray a = (*env)->NewByteArray(env, (jsize)n);
   if (a) (*env)->SetByteArrayRegion(env, a, 0, (jsize)n, (const jbyte *)p);
   return a;
}
JNIEXPORT void JNICALL JF(setSram)(JNIEnv *env, jclass cls, jbyteArray data) {
   size_t n; void *p = rf_sram(&n);
   if (!p || !n || !data) return;
   jsize dn = (*env)->GetArrayLength(env, data);
   (*env)->GetByteArrayRegion(env, data, 0, (jsize)(dn < (jsize)n ? dn : (jsize)n), (jbyte *)p);
}
JNIEXPORT void JNICALL JF(unload)(JNIEnv *env, jclass cls) { rf_unload(); }

/* [largura, altura, ARGB...] para o Bitmap do Android */
JNIEXPORT jintArray JNICALL JF(snapshot)(JNIEnv *env, jclass cls) {
   int w = 0, h = 0;
   uint8_t *px = rf_snapshot(&w, &h);
   if (!px) return 0;
   jintArray a = (*env)->NewIntArray(env, w * h + 2);
   if (a) {
      jint *o = (jint *)malloc(((size_t)w * h + 2) * sizeof(jint));
      if (o) {
         o[0] = w; o[1] = h;
         for (int i = 0; i < w * h; i++) {
            const uint8_t *q = px + (size_t)i * 4;
            o[i + 2] = (jint)(0xFF000000u | ((uint32_t)q[0] << 16) | ((uint32_t)q[1] << 8) | q[2]);
         }
         (*env)->SetIntArrayRegion(env, a, 0, w * h + 2, o);
         free(o);
      }
   }
   free(px);
   return a;
}
#endif
