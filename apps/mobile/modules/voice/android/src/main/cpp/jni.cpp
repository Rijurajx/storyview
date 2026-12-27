#include "ear.h"
#include "mel.h"
#include "mouth.h"
#include "words.h"

#include <jni.h>

static std::string text(JNIEnv * e, jstring s) {
    // Through bytes: JNI's own UTF-8 breaks characters outside the basic plane.
    jclass c = e->FindClass("java/lang/String");
    auto b = (jbyteArray) e->CallObjectMethod(s, e->GetMethodID(c, "getBytes", "(Ljava/lang/String;)[B"), e->NewStringUTF("UTF-8"));
    std::string out((size_t) e->GetArrayLength(b), '\0');
    e->GetByteArrayRegion(b, 0, (jsize) out.size(), (jbyte *) out.data());
    return out;
}
#define VOICE(type, name) extern "C" JNIEXPORT type JNICALL Java_storyview_voice_Engine_##name

VOICE(jlong, open)(JNIEnv * e, jobject, jstring words, jstring sound, jstring steer, jint threads) {
    std::string err;
    return (jlong) mouth_open(text(e, words), text(e, sound), text(e, steer), threads, false, err);
}
VOICE(void, close)(JNIEnv *, jobject, jlong m) { mouth_close((Mouth *) m); }
// `to` is asked to take each piece of sound, on another thread, and answers false to stop.
VOICE(jboolean, say)(JNIEnv * e, jobject, jlong m, jstring words, jobjectArray names, jdoubleArray doses, jdouble rate,
                     jint seed, jobject to) {
    Saying s;
    s.text = text(e, words);
    s.speaker = mouth_firefly();
    s.rate = rate;
    s.seed = (unsigned) seed;
    std::vector<jdouble> d((size_t) e->GetArrayLength(doses));
    e->GetDoubleArrayRegion(doses, 0, (jsize) d.size(), d.data());
    for (size_t i = 0; i < d.size(); ++i) s.feeling[text(e, (jstring) e->GetObjectArrayElement(names, (jsize) i))] = d[i];
    JavaVM * vm;
    e->GetJavaVM(&vm);
    jobject out = e->NewGlobalRef(to);
    jmethodID take = e->GetMethodID(e->GetObjectClass(to), "take", "([S)Z");
    std::string err;
    const bool ok = mouth_say((Mouth *) m, s, [&](const float * pcm, size_t n) {
        JNIEnv * t;
        if (vm->AttachCurrentThread(&t, nullptr) != JNI_OK) return false;
        std::vector<jshort> v(n);
        for (size_t i = 0; i < n; ++i) v[i] = (jshort) (std::clamp(pcm[i], -1.f, 1.f) * 32767);
        jshortArray a = t->NewShortArray((jsize) n);
        t->SetShortArrayRegion(a, 0, (jsize) n, v.data());
        const bool more = t->CallBooleanMethod(out, take, a) && !t->ExceptionCheck();
        if (t->ExceptionCheck()) t->ExceptionClear();
        t->DeleteLocalRef(a);
        vm->DetachCurrentThread();
        return more;
    }, err);
    e->DeleteGlobalRef(out);
    return ok;
}
VOICE(jlong, ear)(JNIEnv *, jobject, jboolean over) { return (jlong) new Ear(over); }
VOICE(jint, hear)(JNIEnv * e, jobject, jlong ear, jshortArray pcm) {
    int16_t b[Ear::frame];
    e->GetShortArrayRegion(pcm, 0, Ear::frame, b);
    return ((Ear *) ear)->hear(b);
}
VOICE(jint, still)(JNIEnv *, jobject, jlong ear) { return ((Ear *) ear)->still(); }
VOICE(jfloatArray, mel)(JNIEnv * e, jobject, jshortArray pcm) {
    static const Mel mel;
    std::vector<int16_t> s((size_t) e->GetArrayLength(pcm));
    e->GetShortArrayRegion(pcm, 0, (jsize) s.size(), s.data());
    int frames;
    const auto v = mel.of(s.data(), s.size(), frames);
    jfloatArray a = e->NewFloatArray((jsize) v.size());
    e->SetFloatArrayRegion(a, 0, (jsize) v.size(), v.data());
    return a;
}
VOICE(jdouble, level)(JNIEnv *, jobject, jlong ear) { return ((Ear *) ear)->level(); }
VOICE(jshortArray, heard)(JNIEnv * e, jobject, jlong ear) {
    const auto & s = ((Ear *) ear)->sound();
    jshortArray a = e->NewShortArray((jsize) s.size());
    e->SetShortArrayRegion(a, 0, (jsize) s.size(), s.data());
    return a;
}
VOICE(void, forget)(JNIEnv *, jobject, jlong ear) { delete (Ear *) ear; }

static std::atomic<bool> stopped{false};
VOICE(jlong, earsOpen)(JNIEnv * e, jobject, jstring model, jint threads) { return (jlong) words_open(text(e, model), threads); }
VOICE(void, earsClose)(JNIEnv *, jobject, jlong w) { words_close((Words *) w); }
VOICE(void, earsStop)(JNIEnv *, jobject, jboolean stop) { stopped = stop; }
// UTF-8 bytes, for the same reason as above.
VOICE(jbyteArray, understand)(JNIEnv * e, jobject, jlong w, jshortArray pcm, jstring language) {
    std::vector<int16_t> s((size_t) e->GetArrayLength(pcm));
    e->GetShortArrayRegion(pcm, 0, (jsize) s.size(), s.data());
    const std::string out = words_heard((Words *) w, s, text(e, language), stopped);
    jbyteArray a = e->NewByteArray((jsize) out.size());
    e->SetByteArrayRegion(a, 0, (jsize) out.size(), (const jbyte *) out.data());
    return a;
}
