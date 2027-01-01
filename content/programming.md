---
title: "Программирование"
---



- :id: 01a27fa9-2309-7c3e-8a1b-2f6d4e8c9a01, en-ru, en
- :globe_with_meridians: When an anomaly occurs, the `outcome` of executing sagas concurrently is different if they were executed `serially`.
- :ru: Когда возникает аномалия, `результат` конкурентного выполнения саг не такой, как если бы они выполнялись `последовательно`.
- :ab: outcome - результат / исход
- :ab: serially - последовательно



---



- :id: 01a28826-a72d-7b4f-9c2e-3a7d5f9b0c12, en-ru, en
- :globe_with_meridians: All three anomalies can `occur`, but the first two are the `most common` and `the most challenging`.
- :ru: Могут `происходить` все три аномалии, но первые две - `самые распространенные` и `самые сложные`.
- :ab: occur - происходить / иметь место
- :ab: the most common - самые распространенные
- :ab: the most challenging - самые сложные

> - happen - это больше житейско-бытовое "случилось". Например, "Вчера со мной такая фигня случилась: иду я, значит, домой и тут..."
> - occur - это больше официальное, книжно-журнально-новостное "произошло". Например, "В штате Флорида произошло наводнение" - "A flood occurred in the state of Florida". Здесь happen в газете не напишут. Или "В результате аварии произошло отключение света в трех многоквартирных домах".
> - happen всегда используется в вопросе к человеку - "Что с тобой / вами случилось?" - "What happened to you?", здесь occur не используется никогда.



---

- :id: 01a28826-e95f-7d61-8e3f-4b8e6a0c1d23, en-ru, en
- :globe_with_meridians: Tasks or threads can be executed in an `arbitrary order` in unstructured concurrency.
- :ab: arbitrary order - произвольный порядок



---

- :id: 01a28827-04fb-7f72-9a4b-5c9f7b1d2e34, en-ru, en
- :globe_with_meridians: These classes provide `a means` of executing tasks concurrently.
- :ab: a means - средство
> -  a means означает и "средство", и "средства", универсальное слово и для единственного, и для множественного числа. "a mean" - не говорят, всегда только с "s".



---

- :id: 01a28827-1b07-7a83-8b5c-6d0a8c2e3f45, en-ru, en
- :globe_with_meridians: The forkjoinpool also `comprises` a `predefined` number of working threads.
- :ab: comprises - включает в себя / содержит
- :ab: predefined - заранее определенный



---

- :id: 01a28827-3971-7b94-9c6d-7e1b9d3f4056, en-ru, en
- :globe_with_meridians: This Future represents the `eventual result` of the asynchronous computation.
- :ab: eventual result - конечный результат.



---

- :id: 01a28827-4a82-7ca5-8d7e-8f2c0e4a5167, en-ru, en
- :globe_with_meridians: That's why `it's paramount to understand` how to configure and utilize existing thread `pods` effectively.
- :ab: it's paramount to understand - крайне важно понимать
- :ab: paramount - первостепенный
- :ab: pods - капсулы



---

- :id: 01a28827-5b93-7db6-9e8f-9a3d1f5b6278, en-ru, en
- :globe_with_meridians: This is the maximum time that `excess` idle threads will wait for new tasks before terminating.
- :ab: excess - избыточный / лишний
- :ab: excess idle threads - избыточные простаивающие потоки



---

- :id: 01a28827-6ca4-7ec7-8f90-0b4e2a6c7389, en-ru, en
- :globe_with_meridians: Threadlocal variables in java offer a way to `confine` data to a specific thread.
- :ab: to confine - ограничивать



---

- :id: 01a28827-7db5-7fd8-9a01-1c5f3b7d849a, en-ru, en
- :globe_with_meridians: `So far`, we have learned the benefits of virtual threads.
- :ab: so far - на данный момент



---

- :id: 01a28827-8ec6-70e9-8b12-2d6a4c8e95ab, en-ru, en
- :globe_with_meridians: `Meticulously` release `permits` within a finally block.
- :ab: meticulously - тщательно / дотошно
- :ab: permits - разрешения



---

- :id: 01a28827-9fd7-71fa-9c23-3e7b5d9f06bc, en-ru, en
- :globe_with_meridians: Let's explore some common scenarios where this synchronization mechanism `proves invaluable`.
- :ab: proves invaluable - оказывается бесценным
- :ab: invaluable - бесценный / неоценимый



---

- :id: 01a28827-a0e8-72ab-8d34-4f8c6e0a17cd, en-ru, en
- :globe_with_meridians: `Graceful degradation` is better than hanging `indefinitely`.
- :ab: graceful degradation - плавная деградация
- :ab: indefinitely - бессрочно / на неопределенный срок
> - graceful - базовое значение "изящный / грациозный", но в технической среде имеет устоявшееся значение "плавный", "постепенный", "без резкого скачка".



---

- :id: 01a28827-b1f9-73bc-9e45-5a9d7f1b28de, en-ru, en
- :globe_with_meridians: Timeouts prevent `indefinite blocking` and improve system `resilience`.
- :ru: Таймауты предотвращают `бессрочную блокировку` и улучшают `устойчивость` системы.
- :ab: indefinite blocking - бессрочная блокировка
- :ab: resilience - устойчивость
> - indefinite blocking - это именно "бессрочная" блокировка, а не "бесконечная". Бесконечная было бы infinite. А тут именно блокирование на неопределенный срок, не обязательно бесконечное.



---

- :id: 01a28827-c20a-74cd-8f56-6b0e8a2c39ef, en-ru, en
- :globe_with_meridians: Modern applications frequently `demand` the ability to handle multiple tasks simultaneously `while` aggregating their results efficiently.
- :ru: Современные приложения `требуют` возможность обрабатывать множество задач одновременно и `в то же время` эффективно собирать их результаты вместе.
- :ab: demand - требуют
- :ab: while - в то же время / при этом



---

- :id: 01a28827-d31b-75de-9a67-7c1f9b3d4a01, en-ru, en
- :globe_with_meridians: Virtual threads `can offer` `dramatic improvements` in throughput.
- :ru: Виртуальные потоки `могут дать` `разительное улучшение` пропускной способности.
- :ab: dramatic improvements - разительные улучшения



---

- :id: 01a28827-e42c-76ef-8b78-8d2a0c4e5b12, en-ru, en
- :globe_with_meridians: The practical `implications`.
- :ru: Практические `последствия`.

> - implications - "последствия", обычно во множественном числе
> - "What are the implications of this decision?" - каковы последствия этого решения?
> - "The implications for the economy are huge" - последствия для экономики огромны



---

- :id: 01a28827-f53d-77f0-9c89-9e3b1d5f6c23, en-ru, en
- :globe_with_meridians: `Eventually`, OS resources will be constrained and thread management overhead becomes the bottleneck.
- :ab: eventually - в конечном итоге / в конце концов



---

- :id: 01a28828-064e-7801-8d9a-0f4c2e6a7d34, en-ru, en
- :globe_with_meridians: This is an important `caveat`.
- :ru: Это важная оговорка.
> - caveat - это "оговорка" в значении "уточнение, предостережение, нюанс, деталь, тонкость, условие".
> - "The contract has a caveat: payment is due within 30 days" - в договоре есть условие
> - "I agree, with one caveat" - я согласен, но с одной оговоркой
> - "Caveat: results may vary" - предупреждение: результаты могут отличаться
> - "The only caveat is the price" - единственный нюанс - цена



---

- :id: 01a28828-175f-7912-9eab-1a5d3f7b8e45, en-ru, en
- :globe_with_meridians: Modern CPUs use cache `coherence protocols` to ensure all cores see a `consistent view` of memory.
- :ab: coherence - согласованность / слаженность / связность
- :ab: coherence protocols - протоколы согласованности
- :ab: consistent - согласованный
- :ab: consistent view - согласованная картина



---

- :id: 01a28828-2860-7a23-8fbc-2b6e4a8c9f56, en-ru, en
- :globe_with_meridians: Now `let's address` the `outstanding obstacles` of Executors package.
- :ab: let's address - давайте разберем
- :ab: outstanding obstacles - оставшиеся нерешенными препятствия
> - outstanding - разные значения в зависимости от контекста. Например "выдающийся". Но здесь именно "оставшиеся нерешенными", потому что речь о препятствиях.



---

- :id: 01a28828-3971-7b34-9acd-3c7f5b9d0a67, en-ru, en
- :globe_with_meridians: Threads will be created `in abundance`, leading to out of memory exceptions.
- :ab: in abundance - в избытке



---

- :id: 01a28828-4a82-7c45-8bde-4d8a6c0e1b78, en-ru, en
- :globe_with_meridians: Threads provide `substantial` `benefits` in web-application scalability.
- :ab: substantial - значительный / существенный
- :ab: benefits - преимущества



---

- :id: 01a28828-5b93-7d56-9cef-5e9b7d1f2c89, en-ru, en
- :globe_with_meridians: This `line of reasoning` is `a bit slippery`.
- :ab: reasoning - рассуждение
- :ab: line of reasoning - ход рассуждений
- :ab: a bit slippery - слегка ненадежный



---

- :id: 01a28828-6ca4-7e67-8df0-6f0c8e2a3d9a, en-ru, en
- :globe_with_meridians: This is `particularly` helpful when we have large numbers of `simultaneous` connections.
- :ab: particularly - особенно
- :ab: particularly helpful - особенно полезный
- :ab: simultaneous - одновременный



---

- :id: 01a28828-7db5-7f78-9e01-7a1d9f3b4eab, en-ru, en
- :globe_with_meridians: The start method `subsequently` calls the run method in a new thread of execution.
- :ab: subsequently - впоследствии / затем / после этого



---

- :id: 01a28828-8ec6-7089-8f12-8b2e0a4c5fbc, en-ru, en
- :globe_with_meridians: This foundational API has remained unchanged for nearly three decades, demonstrating its `robust` design.
- :ab: robust - надежный / устойчивый к сбоям
- :ab: robust - надежная архитектура



---

- :id: 01a28828-9fd7-719a-9a23-9c3f1b5d6a0c, en-ru, en
- :globe_with_meridians: Lambda expressions made the Runnable implementation even more `concise`, since it's a functional interface.
- :ab: concise - краткий



---

- :id: 01a28828-a0e8-72ab-8b34-0d4a2c6e7b1d, en-ru, en
- :globe_with_meridians: By `leveraging` multiple threads, these applications can perform multiple tasks `simultaneously`, `thereby` improving throughput and responsiveness.
- :ab: leveraging - задействовать
- :ab: simultaneously - одновременно
- :ab: thereby - тем самым / таким образом



---

- :id: 01a28828-b1f9-73bc-9c45-1e5b3d7f8c2e, en-ru, en
- :globe_with_meridians: Easier to implement `consistent` error handling.
- :ru: Проще реализовать согласованную обработку ошибок.
- :ab: consistent - согласованный



---

- :id: 01a28828-c20a-74cd-8d56-2f6c4e8a9d3f, en-ru, en
- :globe_with_meridians: May use multiple queues to reduce `contention`.
- :ab: contention - соперничество / конкуренция



---

- :id: 01a28828-d31b-75de-9e67-3a7d5f9b0e40, en-ru, en
- :globe_with_meridians: Actions `taken by` the asynchronous computation happens before actions `following the` corresponding Future.get() in another thread.
- :ru: Действия, выполняемые асинхронным вычислением, происходят перед действиями, следующими за соответствующим вызовом Future.get() в другом потоке.
- :ab: taken by - выполненные / предпринятые
- :ab: following the - следующих за ("после")



---

- :id: 01a28828-e42c-76ef-8f78-4b8e6a0c1f51, en-ru, en
- :globe_with_meridians: Cansellation of a future need not `abruptly` terminate its computation.
- :ab: abruptly - резко
- :ab: abruptly teminate - резко прекращать

