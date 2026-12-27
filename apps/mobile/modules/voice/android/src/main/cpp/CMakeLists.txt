cmake_minimum_required(VERSION 3.22)
project(voice C CXX)
set(CMAKE_C_STANDARD 11)
set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_POSITION_INDEPENDENT_CODE ON)
find_package(Threads REQUIRED)

file(GLOB GGML ggml/src/*.c ggml/src/*.cpp ggml/src/ggml-cpu/*.c ggml/src/ggml-cpu/*.cpp
     ggml/src/ggml-cpu/arch/arm/*.c ggml/src/ggml-cpu/arch/arm/*.cpp ggml/src/ggml-cpu/llamafile/*.cpp ggml/src/ggml-cpu/tiled/*.cpp)
file(GLOB ZONOS zonos3/*.cpp)

# The same engine twice: once for every 64-bit phone, once for those with faster arithmetic (most since 2018).
# VoiceModule looks at the processor and loads the right one.
function(voice name)
  add_library(${name}-engine STATIC ${GGML} ${ZONOS} mouth.cpp firefly.cpp words.cpp whisper/whisper.cpp)
  target_include_directories(${name}-engine PUBLIC . zonos3 ggml/include
    PRIVATE ggml/src ggml/src/ggml-cpu zonos3/vendor zonos3/generated)
  target_compile_definitions(${name}-engine PRIVATE _GNU_SOURCE WHISPER_VERSION="1.8" NDEBUG GGML_USE_CPU GGML_USE_CPU_REPACK
    GGML_USE_LLAMAFILE GGML_SCHED_MAX_COPIES=4)
  target_compile_options(${name}-engine PRIVATE -O3 -w -fvisibility=hidden ${ARGN})
  target_link_libraries(${name}-engine PUBLIC Threads::Threads)
  if (ANDROID)
    add_library(${name} SHARED jni.cpp)
    target_compile_options(${name} PRIVATE -O2 -fvisibility=hidden)
    target_link_libraries(${name} PRIVATE ${name}-engine log)
    target_link_options(${name} PRIVATE -Wl,--exclude-libs,ALL -Wl,--gc-sections -Wl,-z,max-page-size=16384)
  endif()
endfunction()
voice(voice)
voice(voice-fast -march=armv8.2-a+dotprod+fp16)

# A small program for trying the engine outside the app: cmake -DTRY=path/to/try.cpp
if (TRY)
  add_executable(try ${TRY})
  target_link_libraries(try PRIVATE voice-fast-engine)
  add_executable(try-plain ${TRY})
  target_link_libraries(try-plain PRIVATE voice-engine)
  if (HEAR)
    add_executable(hear ${HEAR})
    target_link_libraries(hear PRIVATE voice-fast-engine)
  endif()
endif()
