# The engine calls Taker.take by name.
-keep interface storyview.voice.Taker { *; }
-keepclassmembers class * implements storyview.voice.Taker { boolean take(short[]); }
-keep class storyview.voice.Engine { *; }
# Both of these find their own classes by name from native code.
-keep class com.google.ai.edge.litertlm.** { *; }
-keep class ai.onnxruntime.** { *; }
-dontwarn com.google.ai.edge.litertlm.**
