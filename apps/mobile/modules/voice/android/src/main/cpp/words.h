// Speech to text for one turn of a conversation.
#pragma once
#include <atomic>
#include <cstdint>
#include <string>
#include <vector>

struct Words;
Words * words_open(const std::string & model, int threads);
// `language` is a two-letter code, or "auto". Setting `stop` ends it early.
std::string words_heard(Words * w, const std::vector<int16_t> & pcm, const std::string & language, std::atomic<bool> & stop);
void words_close(Words * w);
