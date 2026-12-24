/* Declarações mínimas de EGL 1.4 e OpenGL ES 3.0 (Khronos). As funções são resolvidas em tempo de
 * execução com dlopen/dlsym, então não é preciso linkar com libEGL/libGLESv3. */
#ifndef GLMIN_H
#define GLMIN_H
#include <stdint.h>
#include <stddef.h>

typedef void *EGLDisplay, *EGLConfig, *EGLSurface, *EGLContext, *EGLNativeWindowType, *EGLNativeDisplayType;
typedef int32_t EGLint;
typedef unsigned int EGLBoolean, EGLenum;
#define EGL_DEFAULT_DISPLAY ((EGLNativeDisplayType)0)
#define EGL_NO_DISPLAY ((EGLDisplay)0)
#define EGL_NO_CONTEXT ((EGLContext)0)
#define EGL_NO_SURFACE ((EGLSurface)0)
#define EGL_FALSE 0
#define EGL_TRUE 1
#define EGL_NONE 0x3038
#define EGL_RED_SIZE 0x3024
#define EGL_GREEN_SIZE 0x3023
#define EGL_BLUE_SIZE 0x3022
#define EGL_ALPHA_SIZE 0x3021
#define EGL_DEPTH_SIZE 0x3025
#define EGL_STENCIL_SIZE 0x3026
#define EGL_SURFACE_TYPE 0x3033
#define EGL_RENDERABLE_TYPE 0x3040
#define EGL_NATIVE_VISUAL_ID 0x302E
#define EGL_WINDOW_BIT 0x0004
#define EGL_PBUFFER_BIT 0x0001
#define EGL_OPENGL_ES2_BIT 0x0004
#define EGL_OPENGL_ES3_BIT 0x0040
#define EGL_CONTEXT_CLIENT_VERSION 0x3098
#define EGL_WIDTH 0x3057
#define EGL_HEIGHT 0x3056
#define EGL_PLATFORM_ANGLE_ANGLE 0x3202
#define EGL_PLATFORM_ANGLE_TYPE_ANGLE 0x3203
#define EGL_PLATFORM_ANGLE_TYPE_VULKAN_ANGLE 0x3450
#define EGL_PLATFORM_ANGLE_DEVICE_TYPE_ANGLE 0x3209
#define EGL_PLATFORM_ANGLE_DEVICE_TYPE_SWIFTSHADER_ANGLE 0x3487

typedef unsigned int GLenum, GLuint, GLbitfield;
typedef int GLint, GLsizei;
typedef unsigned char GLboolean, GLubyte;
typedef float GLfloat;
typedef char GLchar;
typedef intptr_t GLintptr;
typedef intptr_t GLsizeiptr;

#define GL_FALSE 0
#define GL_TRUE 1
#define GL_NO_ERROR 0
#define GL_TEXTURE_2D 0x0DE1
#define GL_TEXTURE0 0x84C0
#define GL_TEXTURE_BINDING_2D 0x8069
#define GL_TEXTURE_MIN_FILTER 0x2801
#define GL_TEXTURE_MAG_FILTER 0x2800
#define GL_TEXTURE_WRAP_S 0x2802
#define GL_TEXTURE_WRAP_T 0x2803
#define GL_CLAMP_TO_EDGE 0x812F
#define GL_LINEAR 0x2601
#define GL_NEAREST 0x2600
#define GL_RGBA 0x1908
#define GL_RGB 0x1907
#define GL_RGBA8 0x8058
#define GL_UNSIGNED_BYTE 0x1401
#define GL_UNSIGNED_SHORT_5_6_5 0x8363
#define GL_UNPACK_ROW_LENGTH 0x0CF2
#define GL_UNPACK_ALIGNMENT 0x0CF5
#define GL_PACK_ALIGNMENT 0x0D05
#define GL_FRAMEBUFFER 0x8D40
#define GL_READ_FRAMEBUFFER 0x8CA8
#define GL_DRAW_FRAMEBUFFER 0x8CA9
#define GL_FRAMEBUFFER_BINDING 0x8CA6
#define GL_READ_FRAMEBUFFER_BINDING 0x8CAA
#define GL_RENDERBUFFER 0x8D41
#define GL_COLOR_ATTACHMENT0 0x8CE0
#define GL_DEPTH_ATTACHMENT 0x8D00
#define GL_STENCIL_ATTACHMENT 0x8D20
#define GL_DEPTH_STENCIL_ATTACHMENT 0x821A
#define GL_DEPTH24_STENCIL8 0x88F0
#define GL_DEPTH_COMPONENT16 0x81A5
#define GL_FRAMEBUFFER_COMPLETE 0x8CD5
#define GL_COLOR_BUFFER_BIT 0x00004000
#define GL_DEPTH_BUFFER_BIT 0x00000100
#define GL_STENCIL_BUFFER_BIT 0x00000400
#define GL_SCISSOR_TEST 0x0C11
#define GL_DEPTH_TEST 0x0B71
#define GL_STENCIL_TEST 0x0B90
#define GL_BLEND 0x0BE2
#define GL_CULL_FACE 0x0B44
#define GL_DITHER 0x0BD0
#define GL_VIEWPORT 0x0BA2
#define GL_SCISSOR_BOX 0x0C10
#define GL_COLOR_WRITEMASK 0x0C23
#define GL_CURRENT_PROGRAM 0x8B8D
#define GL_ARRAY_BUFFER 0x8892
#define GL_ARRAY_BUFFER_BINDING 0x8894
#define GL_VERTEX_ARRAY_BINDING 0x85B5
#define GL_ACTIVE_TEXTURE 0x84E0
#define GL_FLOAT 0x1406
#define GL_TRIANGLE_STRIP 0x0005
#define GL_VERTEX_SHADER 0x8B31
#define GL_FRAGMENT_SHADER 0x8B30
#define GL_COMPILE_STATUS 0x8B81
#define GL_LINK_STATUS 0x8B82
#define GL_VERSION 0x1F02
#define GL_RENDERER 0x1F01

/* lista X-macro: nome, retorno, parâmetros */
#define EGL_FUNCS(X) \
  X(eglGetDisplay, EGLDisplay, (EGLNativeDisplayType)) \
  X(eglInitialize, EGLBoolean, (EGLDisplay, EGLint *, EGLint *)) \
  X(eglChooseConfig, EGLBoolean, (EGLDisplay, const EGLint *, EGLConfig *, EGLint, EGLint *)) \
  X(eglGetConfigAttrib, EGLBoolean, (EGLDisplay, EGLConfig, EGLint, EGLint *)) \
  X(eglCreateContext, EGLContext, (EGLDisplay, EGLConfig, EGLContext, const EGLint *)) \
  X(eglCreateWindowSurface, EGLSurface, (EGLDisplay, EGLConfig, EGLNativeWindowType, const EGLint *)) \
  X(eglCreatePbufferSurface, EGLSurface, (EGLDisplay, EGLConfig, const EGLint *)) \
  X(eglMakeCurrent, EGLBoolean, (EGLDisplay, EGLSurface, EGLSurface, EGLContext)) \
  X(eglSwapBuffers, EGLBoolean, (EGLDisplay, EGLSurface)) \
  X(eglSwapInterval, EGLBoolean, (EGLDisplay, EGLint)) \
  X(eglDestroySurface, EGLBoolean, (EGLDisplay, EGLSurface)) \
  X(eglDestroyContext, EGLBoolean, (EGLDisplay, EGLContext)) \
  X(eglTerminate, EGLBoolean, (EGLDisplay)) \
  X(eglGetError, EGLint, (void)) \
  X(eglQuerySurface, EGLBoolean, (EGLDisplay, EGLSurface, EGLint, EGLint *)) \
  X(eglGetProcAddress, void *, (const char *))

#define GL_FUNCS(X) \
  X(glGetError, GLenum, (void)) \
  X(glGetString, const GLubyte *, (GLenum)) \
  X(glGetIntegerv, void, (GLenum, GLint *)) \
  X(glIsEnabled, GLboolean, (GLenum)) \
  X(glEnable, void, (GLenum)) \
  X(glDisable, void, (GLenum)) \
  X(glViewport, void, (GLint, GLint, GLsizei, GLsizei)) \
  X(glScissor, void, (GLint, GLint, GLsizei, GLsizei)) \
  X(glColorMask, void, (GLboolean, GLboolean, GLboolean, GLboolean)) \
  X(glClearColor, void, (GLfloat, GLfloat, GLfloat, GLfloat)) \
  X(glClear, void, (GLbitfield)) \
  X(glFinish, void, (void)) \
  X(glGenTextures, void, (GLsizei, GLuint *)) \
  X(glDeleteTextures, void, (GLsizei, const GLuint *)) \
  X(glBindTexture, void, (GLenum, GLuint)) \
  X(glActiveTexture, void, (GLenum)) \
  X(glTexParameteri, void, (GLenum, GLenum, GLint)) \
  X(glTexImage2D, void, (GLenum, GLint, GLint, GLsizei, GLsizei, GLint, GLenum, GLenum, const void *)) \
  X(glTexSubImage2D, void, (GLenum, GLint, GLint, GLint, GLsizei, GLsizei, GLenum, GLenum, const void *)) \
  X(glPixelStorei, void, (GLenum, GLint)) \
  X(glReadPixels, void, (GLint, GLint, GLsizei, GLsizei, GLenum, GLenum, void *)) \
  X(glGenFramebuffers, void, (GLsizei, GLuint *)) \
  X(glDeleteFramebuffers, void, (GLsizei, const GLuint *)) \
  X(glBindFramebuffer, void, (GLenum, GLuint)) \
  X(glFramebufferTexture2D, void, (GLenum, GLenum, GLenum, GLuint, GLint)) \
  X(glCheckFramebufferStatus, GLenum, (GLenum)) \
  X(glGenRenderbuffers, void, (GLsizei, GLuint *)) \
  X(glDeleteRenderbuffers, void, (GLsizei, const GLuint *)) \
  X(glBindRenderbuffer, void, (GLenum, GLuint)) \
  X(glRenderbufferStorage, void, (GLenum, GLenum, GLsizei, GLsizei)) \
  X(glFramebufferRenderbuffer, void, (GLenum, GLenum, GLenum, GLuint)) \
  X(glBlitFramebuffer, void, (GLint, GLint, GLint, GLint, GLint, GLint, GLint, GLint, GLbitfield, GLenum)) \
  X(glCreateShader, GLuint, (GLenum)) \
  X(glShaderSource, void, (GLuint, GLsizei, const GLchar *const *, const GLint *)) \
  X(glCompileShader, void, (GLuint)) \
  X(glGetShaderiv, void, (GLuint, GLenum, GLint *)) \
  X(glCreateProgram, GLuint, (void)) \
  X(glAttachShader, void, (GLuint, GLuint)) \
  X(glBindAttribLocation, void, (GLuint, GLuint, const GLchar *)) \
  X(glLinkProgram, void, (GLuint)) \
  X(glGetProgramiv, void, (GLuint, GLenum, GLint *)) \
  X(glUseProgram, void, (GLuint)) \
  X(glGetUniformLocation, GLint, (GLuint, const GLchar *)) \
  X(glUniform1i, void, (GLint, GLint)) \
  X(glUniform4f, void, (GLint, GLfloat, GLfloat, GLfloat, GLfloat)) \
  X(glBindBuffer, void, (GLenum, GLuint)) \
  X(glBindVertexArray, void, (GLuint)) \
  X(glVertexAttribPointer, void, (GLuint, GLint, GLenum, GLboolean, GLsizei, const void *)) \
  X(glEnableVertexAttribArray, void, (GLuint)) \
  X(glDisableVertexAttribArray, void, (GLuint)) \
  X(glDrawArrays, void, (GLenum, GLint, GLsizei))

#endif
